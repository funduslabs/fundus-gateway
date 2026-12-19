import type { IResult } from "@fundusstack/core";
import type { IHttpResponse } from "./interfaces/IHttpResponse.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";
import { sendRequest } from "./sendRequest.ts";

/** The MCP version the gateway speaks. */
const PROTOCOL_VERSION = "2026-07-28";

/**
 * Sends one MCP request over Streamable HTTP, as a client of MCP 2026-07-28
 * does; `params` go next to the request's `_meta`, e.g. a `tools/call`'s
 * `name` and `arguments`, and a `name` is repeated in `Mcp-Name`.
 *
 * @param url - The MCP URL of a server or virtual server at the installation.
 * @param method - The JSON-RPC method, such as `tools/list`.
 * @param accessToken - The bearer token; none for a request that expects the `401` challenge.
 * @param params - The request's `params` besides `_meta`.
 * @returns The response, read in full, or why the request could not be sent.
 */
export function sendMcpRequest(
  url: string,
  method: string,
  accessToken?: string,
  params: Readonly<Record<string, unknown>> = {},
): Promise<IResult<IHttpResponse, IInstallationError>> {
  return sendRequest({
    method: "POST",
    url,
    headers: {
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
      "mcp-protocol-version": PROTOCOL_VERSION,
      "mcp-method": method,
      ...(typeof params["name"] === "string" ? { "mcp-name": params["name"] } : {}),
      ...(accessToken === undefined ? {} : { authorization: `Bearer ${accessToken}` }),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
          "io.modelcontextprotocol/clientCapabilities": {},
          "io.modelcontextprotocol/clientInfo": { name: "fundus-installation-client", version: "1.0.0" },
        },
      },
    }),
  });
}
