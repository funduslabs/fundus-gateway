import type { IResult } from "@fundusstack/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { holdsUseAndAnyTenantPermission } from "../../../services/holdsUseAndAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may read approvals: `mcp-gateway.use`, the
 * operations' permission, and `mcp-gateway.manage_servers` or
 * `mcp-gateway.approve_servers` (.docs/api.md rule 4).
 */
export function canReadApprovals(context: IRequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsUseAndAnyTenantPermission(context, [PERMISSIONS.manageServers, PERMISSIONS.approveServers]);
}
