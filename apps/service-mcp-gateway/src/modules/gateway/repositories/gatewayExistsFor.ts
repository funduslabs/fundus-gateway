import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayTenant } from "../tables/gatewayTenant.ts";

/** Whether the transaction's tenant has provisioned its gateway. */
export async function gatewayExistsFor(transaction: TenantTransaction): Promise<boolean> {
  const rows = await transaction.database
    .select({ id: gatewayTenant.id })
    .from(gatewayTenant)
    .where(and(eq(gatewayTenant.tenantId, transaction.tenantId), eq(gatewayTenant.id, transaction.tenantId)))
    .limit(1);
  return rows.length === 1;
}
