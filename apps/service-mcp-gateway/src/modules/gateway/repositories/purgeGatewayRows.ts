import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayTenant } from "../tables/gatewayTenant.ts";

/** One batch of the tenant purge: up to `limit` gateway rows of the transaction's tenant (ADR 0032 §5). */
export function purgeGatewayRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [gatewayTenant], limit });
}
