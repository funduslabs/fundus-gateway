import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { auditInFlight } from "../tables/auditInFlight.ts";

/**
 * Removes the deadline of a record of the transaction's tenant once it is final.
 *
 * @param transaction - The tenant transaction to write in.
 * @param recordId - The ID of the audit record whose deadline is removed.
 */
export async function deleteInFlight(transaction: ITenantTransaction, recordId: string): Promise<void> {
  await transaction.database
    .delete(auditInFlight)
    .where(and(eq(auditInFlight.tenantId, transaction.tenantId), eq(auditInFlight.recordId, recordId)));
}
