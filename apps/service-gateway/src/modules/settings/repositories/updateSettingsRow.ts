import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { rowOf } from "../../../repositories/rowOf.ts";
import { gatewayTenant } from "../../../tables/gatewayTenant.ts";
import type { ISettings } from "../interfaces/ISettings.ts";

/**
 * Writes the settings of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to write in.
 * @param settings - The settings from now on.
 * @returns The written settings, or `internal` when the tenant has no gateway.
 */
export async function updateSettingsRow(
  transaction: ITenantTransaction,
  settings: ISettings,
): Promise<IResult<ISettings, IRequestError>> {
  return rowOf(
    await transaction.database
      .update(gatewayTenant)
      .set({ isSecondApproverRequired: settings.isSecondApproverRequired, updatedAt: sql`now()` })
      .where(
        and(eq(gatewayTenant.tenantId, transaction.tenantId), eq(gatewayTenant.id, transaction.tenantId)),
      )
      .returning({ isSecondApproverRequired: gatewayTenant.isSecondApproverRequired }),
    "The settings were not updated.",
  );
}
