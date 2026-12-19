import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { gatewayExistsFor } from "../repositories/gatewayExistsFor.ts";

/**
 * Whether the transaction's tenant has provisioned its gateway, for another module that only asks.
 *
 * @param transaction - The tenant transaction to read in.
 * @returns `true` when the tenant's gateway row exists.
 */
export function isGatewayProvisioned(transaction: ITenantTransaction): Promise<boolean> {
  return gatewayExistsFor(transaction);
}
