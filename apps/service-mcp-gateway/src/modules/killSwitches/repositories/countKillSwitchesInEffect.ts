import { and, count, eq, isNull } from "drizzle-orm";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import type { killSwitchScopes } from "../../../constants/killSwitchScopes.ts";
import { killSwitchesSwitch } from "../../../tables/killSwitchesSwitch.ts";

/**
 * Counts the kill switches of the transaction's tenant that stop their
 * target, per scope: `active` and `releasing`, until SpiceDB confirmed the
 * release.
 */
export async function countKillSwitchesInEffect(
  transaction: TenantTransaction,
): Promise<Readonly<Record<(typeof killSwitchScopes)[number], number>>> {
  const rows = await transaction.database
    .select({ scope: killSwitchesSwitch.scope, count: count() })
    .from(killSwitchesSwitch)
    .where(
      and(eq(killSwitchesSwitch.tenantId, transaction.tenantId), isNull(killSwitchesSwitch.releaseAppliedAt)),
    )
    .groupBy(killSwitchesSwitch.scope);
  const countOf = (scope: string) => rows.find((row) => row.scope === scope)?.count ?? 0;
  return { server: countOf("server"), tool: countOf("tool"), person: countOf("person") };
}
