import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller may read kill switches: `mcp-gateway.use_kill_switch`
 * only (.docs/api.md rule 4), since they name the persons stopped and why.
 */
export function canReadKillSwitches(context: RequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsAnyTenantPermission(context, [permissions.useKillSwitch]);
}
