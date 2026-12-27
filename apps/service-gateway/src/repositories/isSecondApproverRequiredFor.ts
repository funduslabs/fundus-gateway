import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { gatewayTenant } from "../tables/gatewayTenant.ts";

/**
 * Whether the transaction's tenant asks for a second person for the approval of a server or a changed tool.
 *
 * @param transaction - The tenant transaction to read in.
 * @returns The tenant's setting; false without a provisioned gateway, which has no servers.
 */
export async function isSecondApproverRequiredFor(transaction: ITenantTransaction): Promise<boolean> {
  const [gateway] = await transaction.database
    .select({ isSecondApproverRequired: gatewayTenant.isSecondApproverRequired })
    .from(gatewayTenant)
    .where(and(eq(gatewayTenant.tenantId, transaction.tenantId), eq(gatewayTenant.id, transaction.tenantId)));
  return gateway?.isSecondApproverRequired === true;
}
