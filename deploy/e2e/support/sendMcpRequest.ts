import type { HttpResponse } from "./interfaces/HttpResponse.ts";
import { sendRequest } from "./sendRequest.ts";

/** The MCP version the gateway speaks. */
const PROTOCOL_VERSION = "2026-07-28";

/** Sends one MCP request over Streamable HTTP, as a client of MCP 2026-07-28 does. */
export function sendMcpRequest(url: string, method: string, accessToken?: string): Promise<HttpResponse> {
  return sendRequest({
    method: "POST",
    url,
    headers: {
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      "mcp-protocol-version": PROTOCOL_VERSION,
      "mcp-method": method,
      ...(accessToken === undefined ? {} : { authorization: `Bearer ${accessToken}` }),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        _meta: {
          "io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
          "io.modelcontextprotocol/clientCapabilities": {},
          "io.modelcontextprotocol/clientInfo": { name: "fundus-e2e-client", version: "1.0.0" },
        },
      },
    }),
  });
}
