import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";
import { virtualServersTool } from "../../../tables/virtualServersTool.ts";

/**
 * One batch of the tenant purge: up to `limit` selected tools, then virtual servers of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param limit - The most rows to delete in this batch.
 * @returns The number of rows deleted, `0` when the tenant has no virtual server rows left.
 */
export function purgeVirtualServerRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [virtualServersTool, virtualServersServer], limit });
}
