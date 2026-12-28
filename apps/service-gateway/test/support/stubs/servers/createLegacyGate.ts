import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import type { StubLegacy } from "./interfaces/StubLegacy.ts";

/**
 * The handshake of a stub that speaks a legacy version, in front of its
 * methods: it answers `initialize` (with an `Mcp-Session-Id` when it keeps
 * sessions) and `notifications/initialized`, and refuses every other
 * request like the reference SDKs do: without a session `400` "Missing
 * session ID", with an unknown or ended one `404`, with another
 * `MCP-Protocol-Version` `400` `-32000`. Returns whether it answered the
 * request; when not, the method runs. `end` forgets every session.
 */
export function createLegacyGate(legacy: StubLegacy): {
  readonly gate: (
    request: IncomingMessage,
    body: Record<string, unknown>,
    response: ServerResponse,
  ) => Promise<boolean>;
  readonly end: () => void;
} {
  const version = legacy.protocolVersion ?? "2025-06-18";
  const keepsSessions = legacy.sessions !== false;
  const sessions = new Set<string>();

  const gate = async (
    request: IncomingMessage,
    body: Record<string, unknown>,
    response: ServerResponse,
  ): Promise<boolean> => {
    const id = body["id"] ?? null;
    if (body["method"] === "initialize") {
      if (legacy.initializeDelayMs !== undefined) await delay(legacy.initializeDelayMs);
      const sessionId = randomUUID().replaceAll("-", "");
      if (keepsSessions) sessions.add(sessionId);
      response.writeHead(200, {
        "content-type": "application/json",
        ...(keepsSessions ? { "mcp-session-id": sessionId } : {}),
      });
      response.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: version,
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: "stub", version: "1.0.0" },
          },
        }),
      );
      return true;
    }
    const refusal =
      modernRefusalOf(request, { id, version, status: legacy.refusesModernWith }) ??
      refusalOf(request, version, keepsSessions ? sessions : undefined);
    if (refusal !== undefined) {
      response
        .writeHead(refusal.status, { "content-type": "application/json" })
        .end(JSON.stringify(refusal.body));
      return true;
    }
    if (body["method"] !== "notifications/initialized") return false;
    response.writeHead(202).end();
    return true;
  };

  return { gate, end: () => sessions.clear() };
}

/** The `-32022` of a request sent as MCP 2026-07-28, when the stub answers one with it (`refusesModernWith`). */
function modernRefusalOf(
  request: IncomingMessage,
  refusal: { readonly id: unknown; readonly version: string; readonly status: number | undefined },
): { readonly status: number; readonly body: unknown } | undefined {
  const { id, version, status } = refusal;
  if (status === undefined || request.headers["mcp-protocol-version"] !== "2026-07-28") return undefined;
  const body = rpcError(id, -32022, `Unsupported protocol version; supported: ${version}.`);
  return {
    status,
    body: { ...body, error: { ...(body["error"] as object), data: { supported: [version] } } },
  };
}

/** Why a request after `initialize` is refused, if it is. */
function refusalOf(
  request: IncomingMessage,
  version: string,
  sessions: ReadonlySet<string> | undefined,
): { readonly status: number; readonly body: unknown } | undefined {
  const sessionId = request.headers["mcp-session-id"];
  if (sessions !== undefined && typeof sessionId !== "string") {
    return { status: 400, body: rpcError("server-error", -32600, "Bad Request: Missing session ID") };
  }
  if (sessions !== undefined && !sessions.has(String(sessionId))) {
    return { status: 404, body: rpcError("server-error", -32600, "Session not found") };
  }
  if (request.headers["mcp-protocol-version"] !== version) {
    return { status: 400, body: rpcError(null, -32000, "Bad Request: Unsupported protocol version") };
  }
  return undefined;
}

/** A JSON-RPC error response. */
function rpcError(id: unknown, code: number, message: string): Record<string, unknown> {
  return { jsonrpc: "2.0", id, error: { code, message } };
}
