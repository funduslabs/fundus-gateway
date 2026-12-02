import { and, eq, isNull, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/**
 * Whether a kill switch of the transaction's tenant stops the user or
 * service account: one of scope `person` that is active or whose release
 * SpiceDB has not confirmed yet. It reads the target index of the kill
 * switches in effect.
 */
export async function isPersonStopped(
  transaction: TenantTransaction,
  person: { readonly type: string; readonly id: string },
): Promise<boolean> {
  const [row] = await transaction.database
    .select({ one: sql`1` })
    .from(killSwitchesSwitch)
    .where(
      and(
        eq(killSwitchesSwitch.tenantId, transaction.tenantId),
        sql`coalesce(${killSwitchesSwitch.toolId}, ${killSwitchesSwitch.serverId}, ${killSwitchesSwitch.personId}) = ${person.id}`,
        eq(killSwitchesSwitch.personType, person.type),
        isNull(killSwitchesSwitch.releaseAppliedAt),
      ),
    )
    .limit(1);
  return row !== undefined;
}
