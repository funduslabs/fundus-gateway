import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../repositories/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import { permissionsGrant } from "../../../tables/permissionsGrant.ts";

/** Marks a grant of the transaction's tenant as `revoking` and returns it. */
export async function markGrantRevoked(
  transaction: ITenantTransaction,
  permissionId: string,
): Promise<IResult<IGrantRow, RequestError>> {
  return rowOf(
    await transaction.database
      .update(permissionsGrant)
      .set({ revokedAt: new Date() })
      .where(and(eq(permissionsGrant.tenantId, transaction.tenantId), eq(permissionsGrant.id, permissionId)))
      .returning(),
    "The grant was not marked as revoked.",
  );
}
