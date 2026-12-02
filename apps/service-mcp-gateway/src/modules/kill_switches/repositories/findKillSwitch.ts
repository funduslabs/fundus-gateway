import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { KillSwitchRow } from "../interfaces/KillSwitchRow.ts";
import { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/**
 * Finds a kill switch of the transaction's tenant. With `lock`, the row
 * stays locked until the transaction ends, so two releases do not both
 * release.
 */
export async function findKillSwitch(
  transaction: TenantTransaction,
  input: { readonly killSwitchId: string; readonly lock?: boolean },
): Promise<KillSwitchRow | undefined> {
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
  const [row] = input.lock === true ? await query.for("update") : await query;
  return row;
}
