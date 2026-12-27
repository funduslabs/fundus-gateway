import type { IListRowsRequest } from "@fundusstack/server-sdk/http";
import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import { settingsChange } from "../../../tables/settingsChange.ts";
import type { ISettingChangeRow } from "../interfaces/ISettingChangeRow.ts";
import { settingChangeSortColumns } from "./settingChangeSortColumns.ts";

/**
 * Reads the changed settings of the transaction's tenant in the sort order, starting after the cursor (keyset
 * pagination).
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The sort, cursor and limit.
 * @returns At most `limit` rows.
 */
export async function listSettingChangeRows(
  transaction: ITenantTransaction,
  input: IListRowsRequest,
): Promise<ISettingChangeRow[]> {
  const { after, orderBy } = sortConditionsOf(input, settingChangeSortColumns, ["changedAt"]);
  return transaction.database
    .select()
    .from(settingsChange)
    .where(and(eq(settingsChange.tenantId, transaction.tenantId), after))
    .orderBy(...orderBy)
    .limit(input.limit);
}
