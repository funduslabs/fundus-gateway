import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { GatewayZedTokenInput } from "../interfaces/GatewayZedTokenInput.ts";
import { gatewayTenant } from "../tables/gatewayTenant.ts";

/** Stores the ZedToken of the gateway object's last relationship write with the tenant's gateway. */
export async function updateGatewayZedToken(
  transaction: TenantTransaction,
  input: GatewayZedTokenInput,
): Promise<void> {
  await transaction.database
    .update(gatewayTenant)
    .set({ zedToken: input.zedToken, updatedAt: sql`now()` })
    .where(and(eq(gatewayTenant.tenantId, transaction.tenantId), eq(gatewayTenant.id, input.id)));
}
