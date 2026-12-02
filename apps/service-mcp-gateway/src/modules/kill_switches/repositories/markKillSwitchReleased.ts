import { and, eq, isNotNull, isNull } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/** Marks a releasing kill switch of the transaction's tenant as `released`: SpiceDB confirmed the deletion. */
export async function markKillSwitchReleased(
  transaction: TenantTransaction,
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
