import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may trigger and release a kill switch on a target: `mcp_gateway/server#stop` on the server, or the server of
 * the tool, and `mcp_gateway/gateway#stop` on the tenant's gateway for a
 * person; both are `mcp-gateway.use_kill_switch` in the first release.
 */
export function mayStop(
  context: IRequestContext,
  target: { readonly serverId: string | null },
): Promise<IResult<boolean, RequestError>> {
  return target.serverId === null
    ? holdsObjectPermission(context, OBJECT_PERMISSIONS.gatewayStop, context.caller.tenantId)
    : holdsObjectPermission(context, OBJECT_PERMISSIONS.serverStop, target.serverId);
}
