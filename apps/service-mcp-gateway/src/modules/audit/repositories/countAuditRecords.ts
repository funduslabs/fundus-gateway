import { count } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { AuditRecordFilters } from "../interfaces/AuditRecordFilters.ts";
import { auditRecord } from "../tables/auditRecord.ts";
import { auditRecordConditionsOf } from "./auditRecordConditionsOf.ts";

/** Counts the records of the transaction's tenant that match the filters. */
export async function countAuditRecords(
  transaction: TenantTransaction,
  filters: AuditRecordFilters,
): Promise<number> {
  const [row] = await transaction.database
    .select({ count: count() })
    .from(auditRecord)
    .where(auditRecordConditionsOf(transaction.tenantId, filters));
  return row?.count ?? 0;
}
