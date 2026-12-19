import type { IResult } from "@fundusstack/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { holdsUseAndAnyTenantPermission } from "../../../services/holdsUseAndAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may read servers and their tools: `mcp-gateway.use`,
 * the operations' permission, and any console permission, since approving
 * and stopping need the target (.docs/api.md rule 4). `mcp-gateway.use`
 * alone reveals no administrative configuration.
 */
export function canReadServers(context: IRequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsUseAndAnyTenantPermission(context, [
    PERMISSIONS.manageServers,
    PERMISSIONS.approveServers,
    PERMISSIONS.useKillSwitch,
  ]);
}
