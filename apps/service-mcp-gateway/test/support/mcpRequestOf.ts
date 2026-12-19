import { PROTOCOL_VERSION } from "@fundusstack/mcp-gateway-upstream";

/**
 * A JSON-RPC request of MCP 2026-07-28 with the `_meta` every request
 * carries (protocol version, no client capabilities, the client's info)
 * and `params` merged in, with further `_meta` entries (a progress token).
 */
export function mcpRequestOf(
  method: string,
  params: Readonly<Record<string, unknown>> = {},
  meta: Readonly<Record<string, unknown>> = {},
): string {
  return JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method,
    params: {
      ...params,
      _meta: {
        "io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
        "io.modelcontextprotocol/clientCapabilities": {},
        "io.modelcontextprotocol/clientInfo": { name: "feature-client", version: "1.0.0" },
        ...meta,
      },
    },
  });
}
