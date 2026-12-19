import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";
import { virtualServersTool } from "../../../tables/virtualServersTool.ts";

/** One batch of the tenant purge: up to `limit` selected tools, then virtual servers of the transaction's tenant. */
export function purgeVirtualServerRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [virtualServersTool, virtualServersServer], limit });
}
