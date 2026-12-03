import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { AuditRecordRow } from "../interfaces/AuditRecordRow.ts";
import { auditRecord } from "../tables/auditRecord.ts";

/** Finds a record of the transaction's tenant. */
export async function findAuditRecord(
  transaction: TenantTransaction,
  input: { readonly recordId: string },
): Promise<AuditRecordRow | undefined> {
  const [row] = await transaction.database
    .select()
    .from(auditRecord)
    .where(and(eq(auditRecord.tenantId, transaction.tenantId), eq(auditRecord.id, input.recordId)))
    .limit(1);
  return row;
}
