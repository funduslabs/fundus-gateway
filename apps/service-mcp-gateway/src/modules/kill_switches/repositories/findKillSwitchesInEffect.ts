import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { KillSwitchRow } from "../interfaces/KillSwitchRow.ts";
import { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/**
 * The newest kill switches of the transaction's tenant that stop a server
 * or a tool (ADR 0023), at most `limit`. Kill switches of a person are
 * left out: they name the person (ADR 0031 §5).
 */
export async function findKillSwitchesInEffect(
  transaction: TenantTransaction,
  input: { readonly limit: number },
): Promise<KillSwitchRow[]> {
  return transaction.database
    .select()
    .from(killSwitchesSwitch)
    .where(
      and(
        eq(killSwitchesSwitch.tenantId, transaction.tenantId),
        isNull(killSwitchesSwitch.releaseAppliedAt),
        inArray(killSwitchesSwitch.scope, ["server", "tool"]),
      ),
    )
    .orderBy(desc(killSwitchesSwitch.triggeredAt), desc(killSwitchesSwitch.id))
    .limit(input.limit);
}
