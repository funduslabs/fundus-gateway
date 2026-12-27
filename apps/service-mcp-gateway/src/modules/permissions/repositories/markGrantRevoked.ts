import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import { permissionsGrant } from "../../../tables/permissionsGrant.ts";

/**
 * Marks a grant of the transaction's tenant as `revoking` and returns it.
 *
 * @param transaction - The tenant transaction to write in.
 * @param permissionId - The ID of the grant to mark.
 * @returns The updated row with its revocation time, or `500` `internal` if the tenant has no such grant.
 */
export async function markGrantRevoked(
  transaction: ITenantTransaction,
  permissionId: string,
): Promise<IResult<IGrantRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .update(permissionsGrant)
      .set({ revokedAt: new Date() })
      .where(and(eq(permissionsGrant.tenantId, transaction.tenantId), eq(permissionsGrant.id, permissionId)))
      .returning(),
    "The grant was not marked as revoked.",
  );
}
