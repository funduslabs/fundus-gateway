import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../shared/database/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { GrantRow } from "../interfaces/GrantRow.ts";
import type { NewGrant } from "../interfaces/NewGrant.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";

/**
 * Inserts a grant of the transaction's tenant. Fails with PostgreSQL's
 * `unique_violation` on `permissions_grant_relationship` when the same
 * relationship is granted already, and with `foreign_key_violation` when
 * its server or tool is gone; either rolls back the whole transaction.
 */
export async function insertGrant(
  transaction: TenantTransaction,
  grant: NewGrant,
): Promise<IResult<GrantRow, RequestError>> {
  return rowOf(
    await transaction.database
      .insert(permissionsGrant)
      .values({ ...grant, tenantId: transaction.tenantId })
      .returning(),
    "The grant was not inserted.",
  );
}
