import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { killSwitchesSwitch } from "../../../tables/killSwitchesSwitch.ts";

/** Deletes every kill switch of the transaction's tenant that names the person, in effect or not, and returns them. */
export function deleteKillSwitchesOfPerson(
  transaction: ITenantTransaction,
  person: { readonly type: string; readonly id: string },
): Promise<IKillSwitchRow[]> {
  return transaction.database
    .delete(killSwitchesSwitch)
    .where(
      and(
        eq(killSwitchesSwitch.tenantId, transaction.tenantId),
        eq(killSwitchesSwitch.personType, person.type),
        eq(killSwitchesSwitch.personId, person.id),
      ),
    )
    .returning();
}
