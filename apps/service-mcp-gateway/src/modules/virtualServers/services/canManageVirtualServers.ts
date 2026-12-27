import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may read and change virtual servers:
 * `mcp-gateway.manage_servers` only (.docs/api.md rule 4). A virtual server
 * is no SpiceDB object, so the tenant-wide permission decides.
 *
 * @param context - The request's context, whose caller is asked about.
 * @returns Whether the caller holds the permission, or the error of a failed check.
 */
export function canManageVirtualServers(context: IRequestContext): Promise<IResult<boolean, IRequestError>> {
  return holdsAnyTenantPermission(context, [PERMISSIONS.manageServers]);
}
