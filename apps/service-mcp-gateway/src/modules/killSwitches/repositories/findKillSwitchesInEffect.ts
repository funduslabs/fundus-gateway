import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { killSwitchesSwitch } from "../../../tables/killSwitchesSwitch.ts";

/**
 * The newest kill switches of the transaction's tenant that stop a server
 * or a tool, at most `limit`. Kill switches of a person are
 * left out: they name the person.
 */
export async function findKillSwitchesInEffect(
  transaction: ITenantTransaction,
  input: { readonly limit: number },
): Promise<IKillSwitchRow[]> {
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
