import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { GatewayZedTokenInput } from "../interfaces/GatewayZedTokenInput.ts";
import { gatewayTenant } from "../tables/gatewayTenant.ts";

/**
 * Stores the ZedToken of the gateway object's last relationship write with
 * the tenant's gateway. Throws when the tenant has no gateway, so the
 * dispatcher records a failure instead of losing the token.
 */
export async function updateGatewayZedToken(
  transaction: TenantTransaction,
  input: GatewayZedTokenInput,
): Promise<void> {
  const updated = await transaction.database
    .update(gatewayTenant)
    .set({ zedToken: input.zedToken, updatedAt: sql`now()` })
    .where(and(eq(gatewayTenant.tenantId, transaction.tenantId), eq(gatewayTenant.id, input.id)))
    .returning({ id: gatewayTenant.id });
  if (updated.length !== 1)
    throw new Error(`The gateway ${input.id} does not exist; its ZedToken was not stored.`);
}
