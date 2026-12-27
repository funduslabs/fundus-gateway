import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import type { INewGrant } from "../interfaces/INewGrant.ts";
import { permissionsGrant } from "../../../tables/permissionsGrant.ts";

/**
 * Inserts a grant of the transaction's tenant. Fails with PostgreSQL's
 * `unique_violation` on `permissions_grant_relationship` when the same
 * relationship is granted already, and with `foreign_key_violation` when
 * its server or tool is gone; either rolls back the whole transaction.
 *
 * @param transaction - The tenant transaction to write in.
 * @param grant - The grant to insert, without its tenant.
 * @returns The inserted row, or `500` `internal` if the statement returned none.
 */
export async function insertGrant(
  transaction: ITenantTransaction,
  grant: INewGrant,
): Promise<IResult<IGrantRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .insert(permissionsGrant)
      .values({ ...grant, tenantId: transaction.tenantId })
      .returning(),
    "The grant was not inserted.",
  );
}
