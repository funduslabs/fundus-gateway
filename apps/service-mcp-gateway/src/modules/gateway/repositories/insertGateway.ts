import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IGatewayRow } from "../interfaces/IGatewayRow.ts";
import { gatewayTenant } from "../../../tables/gatewayTenant.ts";

/**
 * Inserts the gateway of the transaction's tenant. Fails with PostgreSQL's
 * `unique_violation` when the tenant has one already, which rolls back the
 * whole transaction.
 *
 * @param transaction - The tenant transaction to insert in; its tenant ID is also the gateway's ID.
 * @returns The inserted row, or `500` `internal` when the insert returned none.
 */
export async function insertGateway(
  transaction: ITenantTransaction,
): Promise<IResult<IGatewayRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .insert(gatewayTenant)
      .values({ tenantId: transaction.tenantId, id: transaction.tenantId })
      .returning(),
    "The gateway was not inserted.",
  );
}
