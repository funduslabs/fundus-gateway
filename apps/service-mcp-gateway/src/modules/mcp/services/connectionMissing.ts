import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { tenantOriginOf } from "../../../services/tenantOriginOf.ts";
import { CONNECTIONS_PAGE_PATH } from "../../../constants/CONNECTIONS_PAGE_PATH.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IToolCallRequest } from "../interfaces/IToolCallRequest.ts";

/**
 * `-31004` `connection_missing` for a call that needs the person's
 * connection to the target system: the
 * message and `data.url` lead to the console's "My connections" page for
 * the tool's server, absolute on the tenant origin when it is known. The
 * gateway itself cannot connect accounts without key management: then an
 * administrator has to act.
 *
 * @param context - The MCP request's context, whose headers give the tenant origin.
 * @param call - The call with its exposed name and the tool's server.
 * @param cause - Why the connection is missing, such as `connection_rejected` or `connections_unavailable`.
 * @returns The JSON-RPC error, with the link to connect unless connections are unavailable.
 */
export function connectionMissing(
  context: IMcpRequestContext,
  call: IToolCallRequest,
  cause: string,
): IJsonRpcErrorObject {
  if (cause === "connections_unavailable") {
    return {
      code: MCP_ERROR_CODES.connectionMissing,
      message: `The tool ${call.exposedName} needs your connection to its target system, which the MCP gateway cannot store yet; ask an administrator to configure keyManagement.`,
      data: { reason: "connection_missing", cause },
    };
  }
  const url = `${tenantOriginOf(context.request.headers) ?? ""}${CONNECTIONS_PAGE_PATH}?${new URLSearchParams({ server: call.tool.serverId }).toString()}`;
  return {
    code: MCP_ERROR_CODES.connectionMissing,
    message:
      cause === "connection_rejected"
        ? `The target system of ${call.exposedName} did not accept your connection; connect your account again at ${url} and retry.`
        : `The tool ${call.exposedName} needs your connection to its target system; connect your account at ${url} and retry.`,
    data: { reason: "connection_missing", cause, url },
  };
}
