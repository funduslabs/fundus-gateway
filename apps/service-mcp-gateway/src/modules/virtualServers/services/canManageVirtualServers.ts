import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may read and change virtual servers:
 * `mcp-gateway.manage_servers` only (.docs/api.md rule 4). A virtual server
 * is no SpiceDB object, so the tenant-wide permission decides.
 */
export function canManageVirtualServers(context: IRequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsAnyTenantPermission(context, [PERMISSIONS.manageServers]);
}
