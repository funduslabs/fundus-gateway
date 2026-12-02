import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayNotProvisioned } from "../gatewayNotProvisioned.ts";
import { gatewayExistsFor } from "../repositories/gatewayExistsFor.ts";

/**
 * Fails with `409` `gateway_not_provisioned` unless the transaction's
 * tenant has provisioned its gateway: a server is available only through
 * its link to the gateway object (ADR 0001 §2), so nothing is registered
 * before it exists.
 */
export async function requireProvisionedGateway(transaction: TenantTransaction): Promise<void> {
  if (!(await gatewayExistsFor(transaction))) throw gatewayNotProvisioned();
}
