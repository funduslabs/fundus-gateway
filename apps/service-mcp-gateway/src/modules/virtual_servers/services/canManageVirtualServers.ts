import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * Whether the caller may read and change virtual servers:
 * `mcp-gateway.manage_servers` only (.docs/api.md rule 4). A virtual server
 * is no SpiceDB object, so the tenant-wide permission decides.
 */
export function canManageVirtualServers(context: RequestContext): Promise<boolean> {
  return holdsAnyTenantPermission(context, [permissions.manageServers]).then(valueOf);
}
