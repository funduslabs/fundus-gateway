import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { updateGatewayZedToken } from "../repositories/updateGatewayZedToken.ts";

/**
 * Stores a ZedToken with the tenant's gateway as the tenant's latest
 * gateway write (ADR 0001 §8), in the caller's transaction, so a module
 * stores it together with the token of its own resource.
 */
export function recordGatewayZedToken(transaction: TenantTransaction, zedToken: string): Promise<void> {
  return updateGatewayZedToken(transaction, { id: transaction.tenantId, zedToken });
}
