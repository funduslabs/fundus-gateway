import { setTimeout as delay } from "node:timers/promises";
import { gzipSync } from "node:zlib";
import { decodeHeaderValue, PROTOCOL_VERSION } from "@fundusstack/mcp-gateway-upstream";
import { http, HttpResponse } from "msw";
import type { SetupServer } from "msw/node";
import { createLegacyGate } from "./createLegacyGate.ts";
import type { StubAnswer } from "./interfaces/StubAnswer.ts";
import type { StubMcpServer } from "./interfaces/StubMcpServer.ts";
import type { StubMcpServerInput } from "./interfaces/StubMcpServerInput.ts";
import type { StubRequest } from "./interfaces/StubRequest.ts";
import type { StubTool } from "./interfaces/StubTool.ts";

/** Path of the MCP endpoint. */
const MCP_PATH = "/mcp";

/** Path of the Protected Resource Metadata of the endpoint (RFC 9728). */
const METADATA_PATH = "/.well-known/oauth-protected-resource/mcp";

/** How many stub servers this test process has started, for an origin of each. */
let started = 0;

/**
 * Puts an MCP server on the mocked `network` (MSW), at an origin of its
 * own: MCP 2026-07-28 over Streamable HTTP with `tools/list` (paged with
 * `pageSize`) and `tools/call`. Each tool's answer is configurable: a result
 * or a JSON-RPC error, as JSON or on an event stream with progress, raw
 * frames, slow, padded, compressed or as an HTTP error. Tools can change
 * while it runs, every request is recorded, and with `requiredToken` it
 * answers `401` with Protected Resource Metadata. It checks the protocol
 * headers like a strict server: `MCP-Protocol-Version`, `Mcp-Method` and
 * `Mcp-Name` must match the body. With `legacy` it speaks a legacy version
 * instead, `initialize` and sessions included (`createLegacyGate`).
 */
export function startStubMcpServer(network: SetupServer, input: StubMcpServerInput = {}): StubMcpServer {
  started += 1;
  const origin = `http://mcp-${started}.test`;
  let tools: readonly StubTool[] = input.tools ?? [];
  let redirect: { readonly status: number; readonly location: string; count: number } | undefined;
  let closedEarly = 0;
  let closed = false;
  const requests: StubRequest[] = [];
  let legacy = input.legacy === undefined ? undefined : createLegacyGate(input.legacy);

  const listTools = (id: unknown, params: Record<string, unknown>): Response => {
    if (input.listError !== undefined)
      return HttpResponse.json(rpcError(id, input.listError.code, input.listError.message));
    const start = typeof params["cursor"] === "string" ? Number(params["cursor"]) : 0;
    const size = input.pageSize ?? Math.max(tools.length, 1);
    const page = tools.slice(start, start + size).map((tool) => tool.definition);
    const next = start + size < tools.length ? String(start + size) : undefined;
    return HttpResponse.json({
      jsonrpc: "2.0",
      id,
      result: { tools: page, ...(next === undefined ? {} : { nextCursor: next }) },
    });
  };

  const answer = async (
    request: Request,
    id: unknown,
    params: Record<string, unknown>,
    how: StubAnswer,
  ): Promise<Response> => {
    if (how.stream !== true && how.frames === undefined) {
      let answered = false;
      request.signal.addEventListener("abort", () => {
        if (!answered) closedEarly += 1;
      });
      if (how.delayMs !== undefined)
        await delay(how.delayMs, undefined, { signal: request.signal }).catch(() => undefined);
      answered = true;
      if (how.status !== undefined) return new HttpResponse("upstream failure", { status: how.status });
      const body = JSON.stringify(messageOf(id, params, how));
      return how.gzip === true
        ? new HttpResponse(gzipSync(body), {
            headers: { "content-type": "application/json", "content-encoding": "gzip" },
          })
        : new HttpResponse(body, { headers: { "content-type": "application/json" } });
    }
    const chunks = (how.frames ?? streamOf(id, params, how)).map((frame) =>
      typeof frame === "string"
        ? new TextEncoder().encode(frame.replaceAll("{id}", JSON.stringify(id)))
        : frame,
    );
    let ended = false;
    /** Counts a stream the client gave up before its end; it writes nothing more. */
    const giveUp = (): void => {
      if (!ended) closedEarly += 1;
      ended = true;
    };
    request.signal.addEventListener("abort", giveUp);
    const pause = (ms: number): Promise<void> =>
      delay(ms, undefined, { signal: request.signal }).catch(() => undefined);
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        const last = chunks.pop();
        for (const chunk of chunks) {
          if (ended) return;
          controller.enqueue(chunk);
          await pause(5);
        }
        if (how.frames === undefined && how.delayMs !== undefined) await pause(how.delayMs);
        if (ended) return;
        if (last !== undefined) controller.enqueue(last);
        ended = true;
        controller.close();
      },
      cancel: giveUp,
    });
    return new HttpResponse(body, {
      // Chunked, as a Node server streams: a response that ends at the close of its socket
      // makes undici fail an assertion when the client aborted it.
      headers: {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
        "transfer-encoding": "chunked",
      },
    });
  };

  network.use(
    http.get(`${origin}${METADATA_PATH}`, () =>
      closed
        ? HttpResponse.error()
        : HttpResponse.json({ resource: `${origin}${MCP_PATH}`, authorization_servers: [`${origin}/oauth`] }),
    ),
    http.post(`${origin}${MCP_PATH}`, async ({ request }) => {
      if (closed) return HttpResponse.error();
      const body = await readJson(request);
      const headers = Object.fromEntries(request.headers);
      requests.push({ headers, body });
      if (redirect !== undefined && redirect.count > 0) {
        redirect.count -= 1;
        return new HttpResponse(null, { status: redirect.status, headers: { location: redirect.location } });
      }
      if (input.requiredToken !== undefined && headers["authorization"] !== `Bearer ${input.requiredToken}`) {
        return new HttpResponse(null, {
          status: 401,
          headers: { "www-authenticate": `Bearer resource_metadata="${origin}${METADATA_PATH}"` },
        });
      }
      const id = body["id"] ?? null;
      const method = body["method"];
      const params = (body["params"] ?? {}) as Record<string, unknown>;
      const refusal = legacy === undefined ? modernRefusalOf(headers, body) : legacy.gate(headers, body);
      if (refusal !== undefined) return refusal;
      if (method === "tools/list") {
        if (input.listDelayMs !== undefined) await delay(input.listDelayMs);
        return listTools(id, params);
      }
      if (method === "tools/call") {
        const name = headers["mcp-name"];
        if (legacy === undefined && (name === undefined || decodeHeaderValue(name) !== params["name"]))
          return HttpResponse.json(rpcError(id, -32020, "Header mismatch."), { status: 400 });
        const tool = tools.find((entry) => entry.definition.name === params["name"]);
        if (tool === undefined)
          return HttpResponse.json(rpcError(id, -32602, `Unknown tool: ${String(params["name"])}`));
        return answer(request, id, params, tool.answer ?? {});
      }
      return HttpResponse.json(rpcError(id, -32601, "Method not found."), { status: 404 });
    }),
  );

  return {
    url: `${origin}${MCP_PATH}`,
    resourceMetadataUrl: `${origin}${METADATA_PATH}`,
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
    close() {
      closed = true;
    },
  };
}

/**
 * The refusal of a strict MCP 2026-07-28 server, if it refuses: another
 * `MCP-Protocol-Version` (`400` `-32022`), or a version in `_meta` or an
 * `Mcp-Method` that does not match the body (`400` `-32020`).
 */
function modernRefusalOf(
  headers: Record<string, string>,
  body: Record<string, unknown>,
): Response | undefined {
  const id = body["id"] ?? null;
  const params = (body["params"] ?? {}) as Record<string, unknown>;
  const meta = (params["_meta"] ?? {}) as Record<string, unknown>;
  if (headers["mcp-protocol-version"] !== PROTOCOL_VERSION) {
    return HttpResponse.json(
      rpcError(id, -32022, `Unsupported protocol version; supported: ${PROTOCOL_VERSION}.`),
      {
        status: 400,
      },
    );
  }
  if (
    meta["io.modelcontextprotocol/protocolVersion"] !== PROTOCOL_VERSION ||
    headers["mcp-method"] !== body["method"]
  )
    return HttpResponse.json(rpcError(id, -32020, "Header mismatch."), { status: 400 });
  return undefined;
}

/** The JSON-RPC response of a `tools/call`: the result or error the answer names. */
function messageOf(id: unknown, params: Record<string, unknown>, how: StubAnswer): Record<string, unknown> {
  if (how.error !== undefined) return rpcError(id, how.error.code, how.error.message, how.error.data);
  const result = how.result ?? {
    content: [
      {
        type: "text",
        text: `${String(params["name"])} called with ${JSON.stringify(params["arguments"] ?? {})}`,
      },
    ],
  };
  return {
    jsonrpc: "2.0",
    id,
    result: how.padBytes === undefined ? result : { ...result, _meta: { padding: "x".repeat(how.padBytes) } },
  };
}

/** The events of a generated stream: progress and a log message per step, then the response. */
function streamOf(id: unknown, params: Record<string, unknown>, how: StubAnswer): string[] {
  const meta = (params["_meta"] ?? {}) as Record<string, unknown>;
  const events: string[] = [];
  for (let step = 1; step <= (how.progress ?? 0); step += 1) {
    const progress = { progressToken: meta["progressToken"] ?? null, progress: step, total: how.progress };
    events.push(
      `event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", method: "notifications/progress", params: progress })}\n\n`,
      `data: ${JSON.stringify({ jsonrpc: "2.0", method: "notifications/message", params: { level: "info", data: "log" } })}\n\n`,
    );
  }
  events.push(`data: ${JSON.stringify(messageOf(id, params, how))}\n\n`);
  return events;
}

/** The parsed JSON body of a request; `{}` when it is not a JSON object. */
async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const value: unknown = await request.json();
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
