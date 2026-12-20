import { randomUUID } from "node:crypto";
import { HttpResponse } from "msw";
import type { StubLegacy } from "./interfaces/StubLegacy.ts";

/**
 * The handshake of a stub that speaks a legacy version, in front of its
 * methods: it answers `initialize` (with an `Mcp-Session-Id` when it keeps
 * sessions) and `notifications/initialized`, and refuses every other
 * request as the reference SDKs do: without a session `400` "Missing
 * session ID", with an unknown or ended one `404`, with another
 * `MCP-Protocol-Version` `400` `-32000`. `gate` returns the answer of the
 * request, or `undefined` when its method runs; `end` forgets every session.
 */
export function createLegacyGate(legacy: StubLegacy): {
  readonly gate: (headers: Record<string, string>, body: Record<string, unknown>) => Response | undefined;
  readonly end: () => void;
} {
  const version = legacy.protocolVersion ?? "2025-06-18";
  const keepsSessions = legacy.sessions !== false;
  const sessions = new Set<string>();

  const initialize = (id: unknown): Response => {
    const sessionId = randomUUID().replaceAll("-", "");
    if (keepsSessions) sessions.add(sessionId);
    const result = {
      protocolVersion: version,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "stub", version: "1.0.0" },
    };
    return HttpResponse.json(
      { jsonrpc: "2.0", id, result },
      { headers: keepsSessions ? { "mcp-session-id": sessionId } : {} },
    );
  };

  const refusalOf = (headers: Record<string, string>): Response | undefined => {
    const sessionId = headers["mcp-session-id"];
    if (keepsSessions && sessionId === undefined) {
      return HttpResponse.json(rpcError("server-error", -32600, "Bad Request: Missing session ID"), {
        status: 400,
      });
    }
    if (keepsSessions && !sessions.has(sessionId ?? "")) {
      return HttpResponse.json(rpcError("server-error", -32600, "Session not found"), { status: 404 });
    }
    if (headers["mcp-protocol-version"] !== version) {
      return HttpResponse.json(rpcError(null, -32000, "Bad Request: Unsupported protocol version"), {
        status: 400,
      });
    }
    return undefined;
  };

  return {
    gate(headers, body) {
      if (body["method"] === "initialize") return initialize(body["id"] ?? null);
      const refusal = refusalOf(headers);
      if (refusal !== undefined) return refusal;
      if (body["method"] === "notifications/initialized") return new HttpResponse(null, { status: 202 });
      return undefined;
    },
    end: () => sessions.clear(),
  };
}

/** A JSON-RPC error response. */
function rpcError(id: unknown, code: number, message: string): Record<string, unknown> {
  return { jsonrpc: "2.0", id, error: { code, message } };
}
