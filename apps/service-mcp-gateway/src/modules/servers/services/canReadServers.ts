import { permissions } from "@funduslabs/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller may read servers and their tools: any console
 * permission, since approving and stopping need the target (.docs/api.md
 * rule 4). `mcp_gateway.use` alone reveals no administrative configuration.
 */
export function canReadServers(context: RequestContext): Promise<boolean> {
  return holdsAnyTenantPermission(context, [
    permissions.manageServers,
    permissions.approveServers,
    permissions.useKillSwitch,
  ]);
}
