import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayExistsFor } from "../repositories/gatewayExistsFor.ts";

/** Whether the transaction's tenant has provisioned its gateway, for another module that only asks. */
export function isGatewayProvisioned(transaction: TenantTransaction): Promise<boolean> {
  return gatewayExistsFor(transaction);
}
