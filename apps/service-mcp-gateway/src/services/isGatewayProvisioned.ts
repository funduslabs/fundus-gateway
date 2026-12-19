import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { gatewayExistsFor } from "../repositories/gatewayExistsFor.ts";

/** Whether the transaction's tenant has provisioned its gateway, for another module that only asks. */
export function isGatewayProvisioned(transaction: ITenantTransaction): Promise<boolean> {
  return gatewayExistsFor(transaction);
}
