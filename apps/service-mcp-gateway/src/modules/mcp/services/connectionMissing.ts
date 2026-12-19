import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import { tenantOriginOf } from "../../../services/tenantOriginOf.ts";
import { connectionsPagePath } from "../../connections/constants/connectionsPagePath.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";

/**
 * `-31004` `connection_missing` for a call that needs the person's
 * connection to the target system: the
 * message and `data.url` lead to the console's "My connections" page for
 * the tool's server, absolute on the tenant origin when it is known. The
 * gateway itself cannot connect accounts without key management: then an
 * administrator has to act.
 */
export function connectionMissing(
  context: McpRequestContext,
  call: ToolCallRequest,
  cause: string,
): JsonRpcErrorObject {
  if (cause === "connections_unavailable") {
    return {
      code: mcpErrorCodes.connectionMissing,
      message: `The tool ${call.exposedName} needs your connection to its target system, which the MCP gateway cannot store yet; ask an administrator to configure keyManagement.`,
      data: { reason: "connection_missing", cause },
    };
  }
  const url = `${tenantOriginOf(context.request.headers) ?? ""}${connectionsPagePath}?${new URLSearchParams({ server: call.tool.serverId }).toString()}`;
  return {
    code: mcpErrorCodes.connectionMissing,
    message:
      cause === "connection_rejected"
        ? `The target system of ${call.exposedName} did not accept your connection; connect your account again at ${url} and retry.`
        : `The tool ${call.exposedName} needs your connection to its target system; connect your account at ${url} and retry.`,
    data: { reason: "connection_missing", cause, url },
  };
}
