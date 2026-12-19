import { eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { connectionsTarget } from "../../../tables/connectionsTarget.ts";

/** Every target of the transaction's tenant, locked until the transaction ends. */
export function findTargetsOf(
  transaction: ITenantTransaction,
): Promise<(typeof connectionsTarget.$inferSelect)[]> {
  return transaction.database
    .select()
    .from(connectionsTarget)
    .where(eq(connectionsTarget.tenantId, transaction.tenantId))
    .for("update");
}
