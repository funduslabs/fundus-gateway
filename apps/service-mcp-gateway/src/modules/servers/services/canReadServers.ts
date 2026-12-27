import type { IResult } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { holdsUseAndAnyTenantPermission } from "../../../services/holdsUseAndAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may read servers and their tools: `mcp-gateway.use`,
 * the operations' permission, and any console permission, since approving
 * and stopping need the target (.docs/api.md rule 4). `mcp-gateway.use`
 * alone reveals no administrative configuration.
 *
 * @param context - The request, with the caller whose permissions are checked.
 * @returns Whether the caller may read servers, or the error of the permission check.
 */
export function canReadServers(context: IRequestContext): Promise<IResult<boolean, IRequestError>> {
  return holdsUseAndAnyTenantPermission(context, [
    PERMISSIONS.manageServers,
    PERMISSIONS.approveServers,
    PERMISSIONS.useKillSwitch,
  ]);
}
