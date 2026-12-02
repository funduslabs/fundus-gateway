import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { GatewayRow } from "../interfaces/GatewayRow.ts";
import { gatewayTenant } from "../tables/gatewayTenant.ts";

/**
 * Inserts the gateway of the transaction's tenant. Fails with PostgreSQL's
 * `unique_violation` when the tenant has one already, which rolls back the
 * whole transaction.
 */
export async function insertGateway(transaction: TenantTransaction): Promise<GatewayRow> {
  const [row] = await transaction.database
    .insert(gatewayTenant)
    .values({ tenantId: transaction.tenantId, id: transaction.tenantId })
    .returning();
  if (row === undefined) throw new Error("The gateway was not inserted.");
  return row;
}
