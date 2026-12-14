import { permissions } from "@funduslabs/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller may read approvals: `mcp_gateway.manage_servers` or
 * `mcp_gateway.approve_servers` (.docs/api.md rule 4).
 */
export function canReadApprovals(context: RequestContext): Promise<boolean> {
  return holdsAnyTenantPermission(context, [permissions.manageServers, permissions.approveServers]);
}
