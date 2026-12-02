import { headerMismatch } from "../headerMismatch.ts";
import type { McpHeaders } from "../interfaces/McpHeaders.ts";
import type { McpMessage } from "../interfaces/McpMessage.ts";
import { namedMethods } from "../mcpConstants.ts";

/**
 * Compares the protocol headers with the body, which is the authority
 * (ADR 0002 §2.2): `Mcp-Method` must repeat `method` (required on requests;
 * on a notification, whose headers MCP leaves open, only checked when
 * sent), and `Mcp-Name` must repeat `params.name` or `params.uri` of
 * `tools/call`, `prompts/get` and `resources/read`. A missing or differing
 * header is `400` `-32020`. `Mcp-Param-*` headers are compared by the
 * methods that know the tool's pinned input schema.
 */
export function checkMcpHeaders(headers: McpHeaders, message: McpMessage): void {
  const isRequest = message.id !== undefined;
  if (headers.method === undefined ? isRequest : headers.method !== message.method) {
    throw headerMismatch("Mcp-Method", "Mcp-Method must repeat the method of the body.");
  }
  const field = Object.hasOwn(namedMethods, message.method) ? namedMethods[message.method] : undefined;
  if (field !== undefined && (headers.name === undefined || headers.name !== message.params[field])) {
    throw headerMismatch("Mcp-Name", `Mcp-Name must repeat params.${field} of the body.`);
  }
}
