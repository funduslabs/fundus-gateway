import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import { outboxMessage } from "../../../tables/outboxMessage.ts";

/**
 * One batch of the final deletion of a tenant: up to `limit` messages of the
 * transaction's tenant in the outbox, delivered or not. The platform takes
 * no event of a tenant that is being deleted, and deletes its relationships
 * itself.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param limit - The most rows to delete in this batch.
 * @returns The number of deleted rows; `0` once none is left.
 */
export function purgeOutboxRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [outboxMessage], limit });
}
