import type { ICallerPrincipal } from "../../../interfaces/ICallerPrincipal.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";
import { settingsChange } from "../../../tables/settingsChange.ts";
import type { ISettingChangeRow } from "../interfaces/ISettingChangeRow.ts";

/**
 * Records a changed setting of the transaction's tenant.
 *
 * @param transaction - The transaction that changes the setting.
 * @param input - The setting with its old and new value, and who changes it.
 */
export async function insertSettingChange(
  transaction: ITenantTransaction,
  input: Pick<ISettingChangeRow, "setting" | "previousValue" | "newValue"> & {
    readonly changedBy: ICallerPrincipal;
  },
): Promise<void> {
  await transaction.database.insert(settingsChange).values({
    tenantId: transaction.tenantId,
    id: createUuidV7(),
    setting: input.setting,
    previousValue: input.previousValue,
    newValue: input.newValue,
    changedByType: input.changedBy.type,
    changedById: input.changedBy.id,
  });
}
