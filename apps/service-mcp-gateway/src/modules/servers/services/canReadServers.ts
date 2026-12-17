import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { holdsUseAndAnyTenantPermission } from "../../../shared/access/holdsUseAndAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * Whether the caller may read servers and their tools: `mcp-gateway.use`,
 * the operations' permission, and any console permission, since approving
 * and stopping need the target (.docs/api.md rule 4). `mcp-gateway.use`
 * alone reveals no administrative configuration.
 */
export function canReadServers(context: RequestContext): Promise<boolean> {
  return holdsUseAndAnyTenantPermission(context, [
    permissions.manageServers,
    permissions.approveServers,
    permissions.useKillSwitch,
  ]).then(valueOf);
}
