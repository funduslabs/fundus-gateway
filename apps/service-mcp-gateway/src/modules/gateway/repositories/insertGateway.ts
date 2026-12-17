import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../shared/database/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { GatewayRow } from "../interfaces/GatewayRow.ts";
import { gatewayTenant } from "../tables/gatewayTenant.ts";

/**
 * Inserts the gateway of the transaction's tenant. Fails with PostgreSQL's
 * `unique_violation` when the tenant has one already, which rolls back the
 * whole transaction.
 */
export async function insertGateway(
  transaction: TenantTransaction,
): Promise<IResult<GatewayRow, RequestError>> {
  return rowOf(
    await transaction.database
      .insert(gatewayTenant)
      .values({ tenantId: transaction.tenantId, id: transaction.tenantId })
      .returning(),
    "The gateway was not inserted.",
  );
}
