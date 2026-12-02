import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { gzipSync } from "node:zlib";
import { protocolVersion } from "../protocolVersion.ts";
import type { StubAnswer } from "./interfaces/StubAnswer.ts";
import type { StubMcpServer } from "./interfaces/StubMcpServer.ts";
import type { StubMcpServerInput } from "./interfaces/StubMcpServerInput.ts";
import type { StubRequest } from "./interfaces/StubRequest.ts";
import type { StubTool } from "./interfaces/StubTool.ts";

/** Path of the MCP endpoint. */
const MCP_PATH = "/mcp";

/** Path of the Protected Resource Metadata of the endpoint (RFC 9728). */
const METADATA_PATH = "/.well-known/oauth-protected-resource/mcp";

/**
 * Starts an MCP server for tests on `127.0.0.1`: MCP 2026-07-28 over
 * Streamable HTTP with `tools/list` (paged with `pageSize`) and
 * `tools/call`. Each tool's answer is configurable: a result or a JSON-RPC
 * error, as JSON or on an event stream with progress, slow, padded,
 * compressed or as an HTTP error. Tools can change while it runs, every
 * request is recorded, and with `requiredToken` it answers `401` with
 * Protected Resource Metadata. It checks the protocol headers like a strict
 * server: `MCP-Protocol-Version` and `Mcp-Method` must match the body.
 */
export async function startStubMcpServer(input: StubMcpServerInput = {}): Promise<StubMcpServer> {
  let tools: readonly StubTool[] = input.tools ?? [];
  let redirect: { readonly status: number; readonly location: string; count: number } | undefined;
  let closedEarly = 0;
  const requests: StubRequest[] = [];
  let origin = "";

  const handle = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const path = new URL(request.url ?? "/", origin).pathname;
    if (request.method === "GET" && path === METADATA_PATH) {
      return json(response, 200, {
        resource: `${origin}${MCP_PATH}`,
        authorization_servers: [`${origin}/oauth`],
      });
    }
    if (request.method !== "POST" || path !== MCP_PATH) return json(response, 404, { error: "not_found" });
    const body = await readJson(request);
    requests.push({
      path,
      headers: { ...request.headers },
      body,
      remotePort: request.socket.remotePort ?? 0,
    });
    if (redirect !== undefined && redirect.count > 0) {
      redirect.count -= 1;
      response.writeHead(redirect.status, { location: redirect.location }).end();
      return;
    }
    if (
      input.requiredToken !== undefined &&
      request.headers.authorization !== `Bearer ${input.requiredToken}`
    ) {
      response
        .writeHead(401, { "www-authenticate": `Bearer resource_metadata="${origin}${METADATA_PATH}"` })
        .end();
      return;
    }
    const id = body["id"] ?? null;
    const method = body["method"];
    const params = (body["params"] ?? {}) as Record<string, unknown>;
    const meta = (params["_meta"] ?? {}) as Record<string, unknown>;
    if (request.headers["mcp-protocol-version"] !== protocolVersion) {
      return json(
        response,
        400,
        rpcError(id, -32602, `Unsupported protocol version; supported: ${protocolVersion}.`),
      );
    }
    if (
      meta["io.modelcontextprotocol/protocolVersion"] !== protocolVersion ||
      request.headers["mcp-method"] !== method
    ) {
      return json(response, 400, rpcError(id, -32020, "Header mismatch."));
    }
    if (method === "tools/list") {
      if (input.listDelayMs !== undefined) await delay(input.listDelayMs);
      return listTools(response, id, params);
    }
    if (method === "tools/call") {
      if (decodeHeaderValue(request.headers["mcp-name"]) !== params["name"]) {
        return json(response, 400, rpcError(id, -32020, "Header mismatch."));
      }
      const tool = tools.find((entry) => entry.definition.name === params["name"]);
      if (tool === undefined)
        return json(response, 200, rpcError(id, -32602, `Unknown tool: ${String(params["name"])}`));
      return await answer(response, id, params, tool.answer ?? {});
    }
    return json(response, 404, rpcError(id, -32601, "Method not found."));
  };

  const listTools = (response: ServerResponse, id: unknown, params: Record<string, unknown>): void => {
    if (input.listError !== undefined)
      return json(response, 200, rpcError(id, input.listError.code, input.listError.message));
    const start = typeof params["cursor"] === "string" ? Number(params["cursor"]) : 0;
    const size = input.pageSize ?? Math.max(tools.length, 1);
    const page = tools.slice(start, start + size).map((tool) => tool.definition);
    const next = start + size < tools.length ? String(start + size) : undefined;
    json(response, 200, {
      jsonrpc: "2.0",
      id,
      result: { tools: page, ...(next === undefined ? {} : { nextCursor: next }) },
    });
  };

  const answer = async (
    response: ServerResponse,
    id: unknown,
    params: Record<string, unknown>,
    how: StubAnswer,
  ): Promise<void> => {
    response.on("close", () => {
      if (!response.writableFinished) closedEarly += 1;
    });
    if (how.status !== undefined) {
      if (how.delayMs !== undefined) await delay(how.delayMs);
      response.writeHead(how.status, { "content-type": "text/plain" }).end("upstream failure");
      return;
    }
    const result = how.result ?? {
      content: [
        {
          type: "text",
          text: `${String(params["name"])} called with ${JSON.stringify(params["arguments"] ?? {})}`,
        },
      ],
    };
    const message =
      how.error !== undefined
        ? rpcError(id, how.error.code, how.error.message, how.error.data)
        : {
            jsonrpc: "2.0",
            id,
            result:
              how.padBytes === undefined
                ? result
                : { ...result, _meta: { padding: "x".repeat(how.padBytes) } },
          };
    if (how.stream !== true && how.frames === undefined) {
      if (how.delayMs !== undefined) await delay(how.delayMs);
      return send(response, 200, "application/json", JSON.stringify(message), how.gzip === true);
    }
    response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    response.flushHeaders();
    if (how.frames !== undefined) {
      for (const frame of how.frames) {
        response.write(typeof frame === "string" ? frame.replaceAll("{id}", JSON.stringify(id)) : frame);
        await delay(5);
      }
      response.end();
      return;
    }
    const meta = (params["_meta"] ?? {}) as Record<string, unknown>;
    for (let step = 1; step <= (how.progress ?? 0); step += 1) {
      const progress = { progressToken: meta["progressToken"] ?? null, progress: step, total: how.progress };
      response.write(
        `event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", method: "notifications/progress", params: progress })}\n\n`,
      );
      response.write(
        `data: ${JSON.stringify({ jsonrpc: "2.0", method: "notifications/message", params: { level: "info", data: "log" } })}\n\n`,
      );
    }
    if (how.delayMs !== undefined) await delay(how.delayMs);
    if (response.destroyed) return;
    response.end(`data: ${JSON.stringify(message)}\n\n`);
  };

  const server = createServer((request, response) => {
    handle(request, response).catch(() => {
      if (!response.headersSent) response.writeHead(500).end();
      else response.destroy();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    url: `${origin}${MCP_PATH}`,
    resourceMetadataUrl: `${origin}${METADATA_PATH}`,
    requests,
    closedEarly: () => closedEarly,
    setTools(next) {
      tools = next;
    },
    setRedirect(next) {
      redirect = next === undefined ? undefined : { ...next, count: next.count ?? Number.POSITIVE_INFINITY };
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

/** The parsed JSON body of a request; `{}` when it is not a JSON object. */
async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const parts: Buffer[] = [];
  for await (const chunk of request) parts.push(chunk as Buffer);
  try {
    const value: unknown = JSON.parse(Buffer.concat(parts).toString("utf8"));
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/** A header value as the transport encodes it: as it is, or Base64 of UTF-8 as `=?base64?…?=`. */
function decodeHeaderValue(value: string | string[] | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const encoded = /^=\?base64\?([A-Za-z0-9+/=]*)\?=$/u.exec(value)?.[1];
  return encoded === undefined ? value : Buffer.from(encoded, "base64").toString("utf8");
}

/** A JSON-RPC error response. */
function rpcError(id: unknown, code: number, message: string, data?: unknown): Record<string, unknown> {
  return { jsonrpc: "2.0", id, error: { code, message, ...(data === undefined ? {} : { data }) } };
}

/** Writes a JSON body. */
function json(response: ServerResponse, status: number, value: unknown): void {
  send(response, status, "application/json", JSON.stringify(value), false);
}

/** Writes a body, gzip-compressed on request. */
function send(response: ServerResponse, status: number, type: string, body: string, gzip: boolean): void {
  const bytes = gzip ? gzipSync(body) : Buffer.from(body);
  response
    .writeHead(status, { "content-type": type, ...(gzip ? { "content-encoding": "gzip" } : {}) })
    .end(bytes);
}
