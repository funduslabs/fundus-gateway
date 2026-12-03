import { and } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { sortConditionsOf } from "../../../shared/database/sortConditionsOf.ts";
import type { AuditRecordListFilters } from "../interfaces/AuditRecordListFilters.ts";
import type { AuditRecordRow } from "../interfaces/AuditRecordRow.ts";
import { auditRecord } from "../tables/auditRecord.ts";
import { auditRecordConditionsOf } from "./auditRecordConditionsOf.ts";
import { auditRecordSortColumns } from "./auditRecordSortColumns.ts";

/**
 * Reads the records of the transaction's tenant that match the filters, in
 * the sort order, starting after the cursor (keyset pagination). Serves
 * the list and each batch of an export.
 */
export async function listAuditRecordRows(
  transaction: TenantTransaction,
  input: AuditRecordListFilters,
): Promise<AuditRecordRow[]> {
  const { after, orderBy } = sortConditionsOf(input, auditRecordSortColumns, ["startedAt"]);
  return transaction.database
    .select()
    .from(auditRecord)
    .where(and(auditRecordConditionsOf(transaction.tenantId, input), after))
    .orderBy(...orderBy)
    .limit(input.limit);
}
