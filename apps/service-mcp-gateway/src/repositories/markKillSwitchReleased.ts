import { and, eq, isNotNull, isNull } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/**
 * Marks a releasing kill switch of the transaction's tenant as `released`: SpiceDB confirmed the deletion.
 *
 * @param transaction - The tenant transaction to write in.
 * @param killSwitchId - The kill switch's ID; one not releasing or already marked stays as it is.
 */
export async function markKillSwitchReleased(
  transaction: ITenantTransaction,
  killSwitchId: string,
): Promise<void> {
  await transaction.database
    .update(killSwitchesSwitch)
    .set({ releaseAppliedAt: new Date() })
    .where(
      and(
        eq(killSwitchesSwitch.tenantId, transaction.tenantId),
        eq(killSwitchesSwitch.id, killSwitchId),
        isNotNull(killSwitchesSwitch.releasedAt),
        isNull(killSwitchesSwitch.releaseAppliedAt),
      ),
    );
}
