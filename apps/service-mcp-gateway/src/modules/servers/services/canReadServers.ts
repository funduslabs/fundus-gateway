import type { IResult } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { holdsUseAndAnyTenantPermission } from "../../../shared/access/holdsUseAndAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller may read servers and their tools: `mcp-gateway.use`,
 * the operations' permission, and any console permission, since approving
 * and stopping need the target (.docs/api.md rule 4). `mcp-gateway.use`
 * alone reveals no administrative configuration.
 */
export function canReadServers(context: RequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsUseAndAnyTenantPermission(context, [
    permissions.manageServers,
    permissions.approveServers,
    permissions.useKillSwitch,
  ]);
}
