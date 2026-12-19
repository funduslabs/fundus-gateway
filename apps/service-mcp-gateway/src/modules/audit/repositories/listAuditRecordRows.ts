import { and } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import type { IAuditRecordListFilters } from "../interfaces/IAuditRecordListFilters.ts";
import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { auditRecord } from "../../../tables/auditRecord.ts";
import { auditRecordConditionsOf } from "./auditRecordConditionsOf.ts";
import { auditRecordSortColumns } from "./auditRecordSortColumns.ts";

/**
 * Reads the records of the transaction's tenant that match the filters, in
 * the sort order, starting after the cursor (keyset pagination). Serves
 * the list and each batch of an export.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The filters, the sort order, the cursor and the most rows to return.
 * @returns Up to `limit` rows of the page, in the sort order.
 */
export async function listAuditRecordRows(
  transaction: ITenantTransaction,
  input: IAuditRecordListFilters,
): Promise<IAuditRecordRow[]> {
  const { after, orderBy } = sortConditionsOf(input, auditRecordSortColumns, ["startedAt"]);
  return transaction.database
    .select()
    .from(auditRecord)
    .where(and(auditRecordConditionsOf(transaction.tenantId, input), after))
    .orderBy(...orderBy)
    .limit(input.limit);
}
