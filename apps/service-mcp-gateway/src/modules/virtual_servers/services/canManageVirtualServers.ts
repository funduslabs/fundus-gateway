import { permissions } from "@funduslabs/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller may read and change virtual servers:
 * `mcp_gateway.manage_servers` only (docs/api.md rule 4). A virtual server
 * is no SpiceDB object (ADR 0001 §4), so the tenant-wide permission decides.
 */
export function canManageVirtualServers(context: RequestContext): Promise<boolean> {
  return holdsAnyTenantPermission(context, [permissions.manageServers]);
}
