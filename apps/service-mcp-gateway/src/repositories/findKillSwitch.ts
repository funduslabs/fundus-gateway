import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IKillSwitchRow } from "../interfaces/IKillSwitchRow.ts";
import { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/**
 * Finds a kill switch of the transaction's tenant. With `shouldLock`, the row
 * stays locked until the transaction ends, so two releases do not both
 * release.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The kill switch's ID and whether to lock its row.
 * @returns The kill switch's row, or undefined if the tenant has no such kill switch.
 */
export async function findKillSwitch(
  transaction: ITenantTransaction,
  input: { readonly killSwitchId: string; readonly shouldLock?: boolean },
): Promise<IKillSwitchRow | undefined> {
  const query = transaction.database
    .select()
    .from(killSwitchesSwitch)
    .where(
      and(
        eq(killSwitchesSwitch.tenantId, transaction.tenantId),
        eq(killSwitchesSwitch.id, input.killSwitchId),
      ),
    )
    .limit(1);
  const [row] = input.shouldLock === true ? await query.for("update") : await query;
  return row;
}
