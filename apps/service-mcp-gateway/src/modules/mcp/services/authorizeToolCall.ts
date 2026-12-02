import { mcpErrorCodes, objectPermissions } from "@funduslabs/mcp-gateway-contracts";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";

/**
 * Step 1 of the call path (ADR 0017 §2): the authorisation of the call,
 * uncached and fully consistent, so a revoked grant or a kill switch
 * stops the next call (ADR 0001 §3, ADR 0002 §2.6 step 6). `tool#admit`
 * is enforced: without it the call is `-31001`, naming the permission.
 * `undefined` admits the call. Evaluating `tool#call` for the audit in
 * observe mode and the link to the catalog follow with the authorisation
 * work (FUN-76).
 */
export async function authorizeToolCall(
  context: McpRequestContext,
  call: ToolCallRequest,
): Promise<JsonRpcErrorObject | undefined> {
  if (await holdsObjectPermission(context, objectPermissions.toolAdmit, call.tool.toolId)) return undefined;
  return {
    code: mcpErrorCodes.permissionMissing,
    message: `Calling the tool ${call.exposedName} needs the permission ${objectPermissions.toolCall}; the owner of its server or an administrator can grant it to you.`,
    data: { reason: "permission_missing", permission: objectPermissions.toolCall },
  };
}
