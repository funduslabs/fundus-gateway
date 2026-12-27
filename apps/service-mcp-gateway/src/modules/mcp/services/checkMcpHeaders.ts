import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { headerMismatch } from "../errors/headerMismatch.ts";
import type { IMcpError } from "../../../interfaces/IMcpError.ts";
import type { IMcpHeaders } from "../interfaces/IMcpHeaders.ts";
import type { IMcpMessage } from "../interfaces/IMcpMessage.ts";
import { namedMethods } from "../constants/namedMethods.ts";

/**
 * Compares the protocol headers with the body, which is the authority: `Mcp-Method` must repeat `method` (required on requests;
 * on a notification, whose headers MCP leaves open, only checked when
 * sent), and `Mcp-Name` must repeat `params.name` or `params.uri` of
 * `tools/call`, `prompts/get` and `resources/read`. A missing or differing
 * header is `400` `-32020`. `Mcp-Param-*` headers are compared by the
 * methods that know the tool's pinned input schema.
 *
 * @param headers - The protocol headers as read from the request.
 * @param message - The parsed JSON-RPC message of the body.
 * @returns Nothing when the headers match, or the `header_mismatch` error of the first that does not.
 */
export function checkMcpHeaders(headers: IMcpHeaders, message: IMcpMessage): IResult<void, IMcpError> {
  const isRequest = message.id !== undefined;
  if (headers.method === undefined ? isRequest : headers.method !== message.method) {
    return err(headerMismatch("Mcp-Method", "Mcp-Method must repeat the method of the body."));
  }
  const field = Object.hasOwn(namedMethods, message.method) ? namedMethods[message.method] : undefined;
  if (field !== undefined && (headers.name === undefined || headers.name !== message.params[field])) {
    return err(headerMismatch("Mcp-Name", `Mcp-Name must repeat params.${field} of the body.`));
  }
  return ok(undefined);
}
