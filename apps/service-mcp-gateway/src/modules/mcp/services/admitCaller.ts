import { mcpErrorCodes, objectPermissions, permissions } from "@funduslabs/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";

/**
 * `gateway#admitted`, checked on every request without a cache (ADR 0001
 * §3, ADR 0002 §2.5): the caller holds `mcp_gateway.use` and no kill switch
 * stopped them. `undefined` when admitted; otherwise the refusal, chosen by
 * asking SpiceDB once more why (ADR 0002 §9): without `mcp_gateway.use`
 * `-31001` naming it, else `-31003`, without reason or scope.
 */
export async function admitCaller(
  context: Pick<RequestContext, "config" | "caller">,
): Promise<JsonRpcErrorObject | undefined> {
  if (await holdsObjectPermission(context, objectPermissions.gatewayAdmitted, context.caller.tenantId)) {
    return undefined;
  }
  if (!(await holdsAnyTenantPermission(context, [permissions.use]))) {
    return {
      code: mcpErrorCodes.permissionMissing,
      message: `Using the MCP gateway needs the permission ${permissions.use}; an administrator of your organization can give it to you.`,
      data: { reason: "permission_missing", permission: permissions.use },
    };
  }
  return {
    code: mcpErrorCodes.stopped,
    message: "An administrator has stopped your access to the MCP gateway.",
    data: { reason: "stopped" },
  };
}
