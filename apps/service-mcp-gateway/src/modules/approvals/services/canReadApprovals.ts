import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { holdsUseAndAnyTenantPermission } from "../../../shared/access/holdsUseAndAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * Whether the caller may read approvals: `mcp-gateway.use`, the
 * operations' permission, and `mcp-gateway.manage_servers` or
 * `mcp-gateway.approve_servers` (.docs/api.md rule 4).
 */
export function canReadApprovals(context: RequestContext): Promise<boolean> {
  return holdsUseAndAnyTenantPermission(context, [
    permissions.manageServers,
    permissions.approveServers,
  ]).then(valueOf);
}
