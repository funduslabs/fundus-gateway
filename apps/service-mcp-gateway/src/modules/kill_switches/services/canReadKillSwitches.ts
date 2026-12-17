import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * Whether the caller may read kill switches: `mcp-gateway.use_kill_switch`
 * only (.docs/api.md rule 4), since they name the persons stopped and why.
 */
export function canReadKillSwitches(context: RequestContext): Promise<boolean> {
  return holdsAnyTenantPermission(context, [permissions.useKillSwitch]).then(valueOf);
}
