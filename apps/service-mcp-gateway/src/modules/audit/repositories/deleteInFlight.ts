import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { auditInFlight } from "../tables/auditInFlight.ts";

/** Removes the deadline of a record of the transaction's tenant once it is final. */
export async function deleteInFlight(transaction: TenantTransaction, recordId: string): Promise<void> {
  await transaction.database
    .delete(auditInFlight)
    .where(and(eq(auditInFlight.tenantId, transaction.tenantId), eq(auditInFlight.recordId, recordId)));
}
