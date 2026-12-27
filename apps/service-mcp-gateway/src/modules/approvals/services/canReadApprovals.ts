import type { IResult } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { holdsUseAndAnyTenantPermission } from "../../../services/holdsUseAndAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may read approvals: `mcp-gateway.use`, the
 * operations' permission, and `mcp-gateway.manage_servers` or
 * `mcp-gateway.approve_servers` (.docs/api.md rule 4).
 *
 * @param context - The request's context with the caller and tenant.
 * @returns Whether the caller holds the permissions, or an error if they could not be checked.
 */
export function canReadApprovals(context: IRequestContext): Promise<IResult<boolean, IRequestError>> {
  return holdsUseAndAnyTenantPermission(context, [PERMISSIONS.manageServers, PERMISSIONS.approveServers]);
}
