import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may read grants and check another person's access:
 * `mcp-gateway.manage_servers` only (.docs/api.md rule 4), since grants
 * show who may use what.
 *
 * @param context - The request's context, whose caller is asked about.
 * @returns Whether the caller holds the permission, or the error of a failed check.
 */
export function canReadPermissions(context: IRequestContext): Promise<IResult<boolean, IRequestError>> {
  return holdsAnyTenantPermission(context, [PERMISSIONS.manageServers]);
}
