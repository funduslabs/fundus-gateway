import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { virtualServersServer } from "../tables/virtualServersServer.ts";
import { virtualServersTool } from "../tables/virtualServersTool.ts";

/** One batch of the tenant purge: up to `limit` selected tools, then virtual servers of the transaction's tenant (ADR 0032 §5). */
export function purgeVirtualServerRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [virtualServersTool, virtualServersServer], limit });
}
