import type { IResult } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { holdsUseAndAnyTenantPermission } from "../../../shared/access/holdsUseAndAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller may read approvals: `mcp-gateway.use`, the
 * operations' permission, and `mcp-gateway.manage_servers` or
 * `mcp-gateway.approve_servers` (.docs/api.md rule 4).
 */
export function canReadApprovals(context: RequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsUseAndAnyTenantPermission(context, [permissions.manageServers, permissions.approveServers]);
}
