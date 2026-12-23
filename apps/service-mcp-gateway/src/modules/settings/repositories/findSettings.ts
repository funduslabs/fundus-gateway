import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { gatewayTenant } from "../../../tables/gatewayTenant.ts";
import type { ISettings } from "../interfaces/ISettings.ts";

/**
 * The settings of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to read in.
 * @param options - Whether to lock the row for a change in the same transaction.
 * @returns The settings, or undefined when the tenant's gateway is not provisioned.
 */
export async function findSettings(
  transaction: ITenantTransaction,
  options?: { readonly shouldLock: boolean },
): Promise<ISettings | undefined> {
  const query = transaction.database
    .select({ isSecondApproverRequired: gatewayTenant.isSecondApproverRequired })
    .from(gatewayTenant)
    .where(and(eq(gatewayTenant.tenantId, transaction.tenantId), eq(gatewayTenant.id, transaction.tenantId)));
  const [settings] = await (options?.shouldLock === true ? query.for("update") : query);
  return settings;
}
