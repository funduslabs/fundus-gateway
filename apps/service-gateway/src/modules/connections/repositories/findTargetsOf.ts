import { eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { connectionsTarget } from "../../../tables/connectionsTarget.ts";

/**
 * Every target of the transaction's tenant, locked until the transaction ends.
 *
 * @param transaction - The tenant transaction to read and lock in.
 * @returns The tenant's target rows, one per server with a discovered target.
 */
export function findTargetsOf(
  transaction: ITenantTransaction,
): Promise<(typeof connectionsTarget.$inferSelect)[]> {
  return transaction.database
    .select()
    .from(connectionsTarget)
    .where(eq(connectionsTarget.tenantId, transaction.tenantId))
    .for("update");
}
