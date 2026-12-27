import type { IGatewayTransaction } from "../../../interfaces/IGatewayTransaction.ts";
import { gatewayTenant } from "../../../tables/gatewayTenant.ts";

/**
 * The tenants with a gateway, read in a transaction of `withSecretBindingSweeperTransaction`.
 *
 * @param database - The marked transaction, which may read the rows of every tenant.
 * @returns The IDs of those tenants, sorted.
 */
export async function findGatewayTenants(database: IGatewayTransaction): Promise<string[]> {
  const rows = await database.select({ tenantId: gatewayTenant.tenantId }).from(gatewayTenant);
  return rows.map((row) => row.tenantId).toSorted();
}
