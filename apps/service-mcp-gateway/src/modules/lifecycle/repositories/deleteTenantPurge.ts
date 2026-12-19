import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { tenantPurge } from "../../../tables/tenantPurge.ts";

/** Removes the purge record of the transaction's tenant once its last step is done. */
export async function deleteTenantPurge(transaction: TenantTransaction): Promise<void> {
  await transaction.database
    .delete(tenantPurge)
    .where(and(eq(tenantPurge.tenantId, transaction.tenantId), eq(tenantPurge.id, transaction.tenantId)));
}
