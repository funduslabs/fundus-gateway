import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { AuditRecordRow } from "../interfaces/AuditRecordRow.ts";
import { auditRecord } from "../tables/auditRecord.ts";

/** Inserts an audit record of the transaction's tenant, `in_flight` or `final`. */
export async function insertAuditRecord(
  transaction: TenantTransaction,
  values: Omit<typeof auditRecord.$inferInsert, "tenantId">,
): Promise<AuditRecordRow> {
  const [row] = await transaction.database
    .insert(auditRecord)
    .values({ ...values, tenantId: transaction.tenantId })
    .returning();
  if (row === undefined) throw new Error("The audit record was not inserted.");
  return row;
}
