import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { gzipSync } from "node:zlib";
import { createLegacyGate } from "./createLegacyGate.ts";
import { decodeHeaderValue } from "./decodeHeaderValue.ts";
import type { StubAnswer } from "./interfaces/StubAnswer.ts";
import type { StubMcpServer } from "./interfaces/StubMcpServer.ts";
import type { StubMcpServerInput } from "./interfaces/StubMcpServerInput.ts";
import type { StubRequest } from "./interfaces/StubRequest.ts";
import type { StubTool } from "./interfaces/StubTool.ts";

/** The one MCP protocol version the stub speaks, as the gateway does. */
const protocolVersion = "2026-07-28";

/** Path of the MCP endpoint. */
const MCP_PATH = "/mcp";

/** Path of the Protected Resource Metadata of the endpoint (RFC 9728). */
const METADATA_PATH = "/.well-known/oauth-protected-resource/mcp";

/** Path of the same metadata where only the challenge names it (`metadataAt: "challenge"`). */
const NAMED_METADATA_PATH = "/sign-in/resource";

/**
 * Starts an MCP server for tests, on `127.0.0.1` unless `host` says otherwise: MCP 2026-07-28 over
 * Streamable HTTP with `tools/list` (paged with `pageSize`) and
 * `tools/call`. Each tool's answer is configurable: a result or a JSON-RPC
 * error, as JSON or on an event stream with progress, slow, padded,
 * compressed or as an HTTP error. Tools and version can change while it runs, every
 * request is recorded, and with `requiredToken` or `authorizationServer` it
 * answers `401` with Protected Resource Metadata naming that server. It checks the protocol headers like a strict
 * server: `MCP-Protocol-Version` and `Mcp-Method` must match the body. With `legacy` it speaks a legacy version
 * instead, `initialize` and sessions included (`createLegacyGate`).
 */
export async function startStubMcpServer(input: StubMcpServerInput = {}): Promise<StubMcpServer> {
  let tools: readonly StubTool[] = input.tools ?? [];
  let redirect: { readonly status: number; readonly location: string; count: number } | undefined;
  let closedEarly = 0;
  const requests: StubRequest[] = [];
  let origin = "";
  const metadataPath = input.metadataAt === "challenge" ? NAMED_METADATA_PATH : METADATA_PATH;
  let legacy = input.legacy === undefined ? undefined : createLegacyGate(input.legacy);

  const handle = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const path = new URL(request.url ?? "/", origin).pathname;
    if (request.method === "GET" && path === metadataPath) {
      return json(response, 200, {
        resource: `${origin}${MCP_PATH}`,
        authorization_servers: [input.authorizationServer?.issuer ?? `${origin}/oauth`],
        ...(input.authorizationServer === undefined ? {} : { scopes_supported: ["read"] }),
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
    if (!authorized(request.headers.authorization)) {
      const named = `Bearer resource_metadata="${origin}${metadataPath}"`;
      response
        .writeHead(401, { "www-authenticate": input.metadataAt === "well-known" ? "Bearer" : named })
        .end();
      return;
    }
    const id = body["id"] ?? null;
    const method = body["method"];
    const params = (body["params"] ?? {}) as Record<string, unknown>;
    if (legacy !== undefined) {
      if (await legacy.gate(request, body, response)) return;
    } else if (refuseModern(request, response, body)) {
      return;
    }
    if (method === "tools/list") {
      if (input.listDelayMs !== undefined) await delay(input.listDelayMs);
      return listTools(response, id, params);
    }
    if (method === "tools/call") {
      const name = request.headers["mcp-name"];
      if (legacy === undefined && (typeof name !== "string" || decodeHeaderValue(name) !== params["name"])) {
        return json(response, 400, rpcError(id, -32020, "Header mismatch."));
      }
      const tool = tools.find((entry) => entry.definition.name === params["name"]);
      if (tool === undefined)
        return json(response, 200, rpcError(id, -32602, `Unknown tool: ${String(params["name"])}`));
      return await answer(response, id, params, tool.answer ?? {});
    }
    return json(response, 404, rpcError(id, -32601, "Method not found."));
  };

  /** Whether a request carries the token the server wants: `requiredToken`, or one the authorization server issued. */
  const authorized = (authorization: string | undefined): boolean => {
    if (input.requiredToken === undefined && input.authorizationServer === undefined) return true;
    if (input.requiredToken !== undefined && authorization === `Bearer ${input.requiredToken}`) return true;
    const token = /^Bearer (.+)$/u.exec(authorization ?? "")?.[1];
    return token !== undefined && input.authorizationServer?.acceptsToken(token) === true;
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
      if (how.error !== undefined) {
        const { code, message, data } = how.error;
        return json(response, how.status, rpcError(id, code, message, data));
      }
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
        response.write(typeof frame === "string" ? filled(frame, id, message) : Buffer.from(frame));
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
  const host = input.host ?? "127.0.0.1";
  await new Promise<void>((resolve) => server.listen(input.port ?? 0, host, resolve));
  origin = input.origin ?? `http://${host}:${(server.address() as AddressInfo).port}`;

  return {
    url: `${origin}${MCP_PATH}`,
    resourceMetadataUrl: `${origin}${metadataPath}`,
    requests,
    closedEarly: () => closedEarly,
    setTools(next) {
      tools = next;
    },
    endSessions() {
      legacy?.end();
    },
    setLegacy(next) {
      legacy = next === undefined ? undefined : createLegacyGate(next);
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

/**
 * Refuses a request as a strict MCP 2026-07-28 server does: another
 * `MCP-Protocol-Version` (`400` `-32022`), or a version in `_meta` or an
 * `Mcp-Method` that does not match the body (`400` `-32020`).
 */
function refuseModern(
  request: IncomingMessage,
  response: ServerResponse,
  body: Record<string, unknown>,
): boolean {
  const id = body["id"] ?? null;
  const params = (body["params"] ?? {}) as Record<string, unknown>;
  const meta = (params["_meta"] ?? {}) as Record<string, unknown>;
  if (request.headers["mcp-protocol-version"] !== protocolVersion) {
    json(
      response,
      400,
      rpcError(id, -32022, `Unsupported protocol version; supported: ${protocolVersion}.`, {
        supported: [protocolVersion],
        requested: request.headers["mcp-protocol-version"],
      }),
    );
    return true;
  }
  if (
    meta["io.modelcontextprotocol/protocolVersion"] !== protocolVersion ||
    request.headers["mcp-method"] !== body["method"]
  ) {
    json(response, 400, rpcError(id, -32020, "Header mismatch."));
    return true;
  }
  return false;
}

/** A frame with its placeholders filled in (`StubAnswer.frames`). */
function filled(frame: string, id: unknown, message: Record<string, unknown>): string {
  const answer = JSON.stringify(message);
  const middle = answer.indexOf(",") + 1;
  // Replaced by functions: a string would read `$` in the answer as a pattern.
  return frame
    .replaceAll("{id}", () => JSON.stringify(id))
    .replaceAll("{answer}", () => answer)
    .replaceAll("{answerStart}", () => answer.slice(0, middle))
    .replaceAll("{answerEnd}", () => answer.slice(middle));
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
