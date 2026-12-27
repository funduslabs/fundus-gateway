import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { tenantPurge } from "../../../tables/tenantPurge.ts";

/**
 * Removes the purge record of the transaction's tenant once its last step is done.
 *
 * @param transaction - The tenant transaction to delete in.
 */
export async function deleteTenantPurge(transaction: ITenantTransaction): Promise<void> {
  await transaction.database
    .delete(tenantPurge)
    .where(and(eq(tenantPurge.tenantId, transaction.tenantId), eq(tenantPurge.id, transaction.tenantId)));
}
