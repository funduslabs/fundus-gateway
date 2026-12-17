import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller may read grants and check another person's access:
 * `mcp-gateway.manage_servers` only (.docs/api.md rule 4), since grants
 * show who may use what.
 */
export function canReadPermissions(context: RequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsAnyTenantPermission(context, [permissions.manageServers]);
}
