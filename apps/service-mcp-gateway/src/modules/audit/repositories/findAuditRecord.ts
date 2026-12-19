import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { auditRecord } from "../../../tables/auditRecord.ts";

/** Finds a record of the transaction's tenant. */
export async function findAuditRecord(
  transaction: ITenantTransaction,
  input: { readonly recordId: string },
): Promise<IAuditRecordRow | undefined> {
  const [row] = await transaction.database
    .select()
    .from(auditRecord)
    .where(and(eq(auditRecord.tenantId, transaction.tenantId), eq(auditRecord.id, input.recordId)))
    .limit(1);
  return row;
}
