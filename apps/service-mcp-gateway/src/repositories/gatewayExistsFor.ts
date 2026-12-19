import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { gatewayTenant } from "../tables/gatewayTenant.ts";

/**
 * Whether the transaction's tenant has provisioned its gateway.
 *
 * @param transaction - The tenant transaction to read in.
 * @returns True if the tenant's gateway row exists.
 */
export async function gatewayExistsFor(transaction: ITenantTransaction): Promise<boolean> {
  const rows = await transaction.database
    .select({ id: gatewayTenant.id })
    .from(gatewayTenant)
    .where(and(eq(gatewayTenant.tenantId, transaction.tenantId), eq(gatewayTenant.id, transaction.tenantId)))
    .limit(1);
  return rows.length === 1;
}
