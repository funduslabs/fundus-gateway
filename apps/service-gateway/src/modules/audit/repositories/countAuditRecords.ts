import { count } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IAuditRecordFilters } from "../interfaces/IAuditRecordFilters.ts";
import { auditRecord } from "../../../tables/auditRecord.ts";
import { auditRecordConditionsOf } from "./auditRecordConditionsOf.ts";

/**
 * Counts the records of the transaction's tenant that match the filters.
 *
 * @param transaction - The tenant transaction to read in.
 * @param filters - The parsed filters; an empty list or an unset time filters nothing.
 * @returns The number of matching records, `0` when none match.
 */
export async function countAuditRecords(
  transaction: ITenantTransaction,
  filters: IAuditRecordFilters,
): Promise<number> {
  const [row] = await transaction.database
    .select({ count: count() })
    .from(auditRecord)
    .where(auditRecordConditionsOf(transaction.tenantId, filters));
  return row?.count ?? 0;
}
