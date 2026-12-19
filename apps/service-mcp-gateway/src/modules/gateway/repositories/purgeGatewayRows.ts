import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { gatewayTenant } from "../../../tables/gatewayTenant.ts";

/**
 * One batch of the tenant purge: up to `limit` gateway rows of the transaction's tenant.
 *
 * @param transaction - The transaction of the tenant being purged.
 * @param limit - The most rows to delete in this batch.
 * @returns The number of deleted rows; `0` when the tenant has none left.
 */
export function purgeGatewayRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [gatewayTenant], limit });
}
