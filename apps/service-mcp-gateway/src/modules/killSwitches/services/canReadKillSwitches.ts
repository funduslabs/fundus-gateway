import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may read kill switches: `mcp-gateway.use_kill_switch`
 * only (.docs/api.md rule 4), since they name the persons stopped and why.
 *
 * @param context - The request context of the caller.
 * @returns Whether the caller holds `mcp-gateway.use_kill_switch`, or the error of the permission check.
 */
export function canReadKillSwitches(context: IRequestContext): Promise<IResult<boolean, IRequestError>> {
  return holdsAnyTenantPermission(context, [PERMISSIONS.useKillSwitch]);
}
