import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { KillSwitchRow } from "../interfaces/KillSwitchRow.ts";
import { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/** Marks a kill switch of the transaction's tenant as `releasing`, by whom and why, and returns it. */
export async function markKillSwitchReleasing(
  transaction: TenantTransaction,
  input: {
    readonly killSwitchId: string;
    readonly reason: string;
    readonly releasedByType: string;
    readonly releasedById: string;
  },
): Promise<KillSwitchRow> {
  const [row] = await transaction.database
    .update(killSwitchesSwitch)
    .set({
      releaseReason: input.reason,
      releasedByType: input.releasedByType,
      releasedById: input.releasedById,
      releasedAt: new Date(),
    })
    .where(
      and(
        eq(killSwitchesSwitch.tenantId, transaction.tenantId),
        eq(killSwitchesSwitch.id, input.killSwitchId),
      ),
    )
    .returning();
  if (row === undefined) throw new Error("The kill switch was not marked as releasing.");
  return row;
}
