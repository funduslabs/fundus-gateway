import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { gatewayTenant } from "../../../tables/gatewayTenant.ts";

/** One batch of the tenant purge: up to `limit` gateway rows of the transaction's tenant. */
export function purgeGatewayRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [gatewayTenant], limit });
}
