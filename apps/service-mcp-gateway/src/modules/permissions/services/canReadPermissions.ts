import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * Whether the caller may read grants and check another person's access:
 * `mcp-gateway.manage_servers` only (.docs/api.md rule 4), since grants
 * show who may use what.
 */
export function canReadPermissions(context: RequestContext): Promise<boolean> {
  return holdsAnyTenantPermission(context, [permissions.manageServers]).then(valueOf);
}
