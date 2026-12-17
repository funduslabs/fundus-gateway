import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller may trigger and release a kill switch on a target: `mcp_gateway/server#stop` on the server, or the server of
 * the tool, and `mcp_gateway/gateway#stop` on the tenant's gateway for a
 * person; both are `mcp-gateway.use_kill_switch` in the first release.
 */
export function mayStop(
  context: RequestContext,
  target: { readonly serverId: string | null },
): Promise<IResult<boolean, RequestError>> {
  return target.serverId === null
    ? holdsObjectPermission(context, objectPermissions.gatewayStop, context.caller.tenantId)
    : holdsObjectPermission(context, objectPermissions.serverStop, target.serverId);
}
