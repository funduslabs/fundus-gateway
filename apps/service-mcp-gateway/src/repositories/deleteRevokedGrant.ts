import { and, eq, isNotNull } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";

/**
 * Deletes a grant of the transaction's tenant if it is revoked.
 *
 * @param transaction - The tenant transaction to write in.
 * @param permissionId - The grant's ID; a grant that is not revoked stays.
 */
export async function deleteRevokedGrant(
  transaction: ITenantTransaction,
  permissionId: string,
): Promise<void> {
  await transaction.database
    .delete(permissionsGrant)
    .where(
      and(
        eq(permissionsGrant.tenantId, transaction.tenantId),
        eq(permissionsGrant.id, permissionId),
        isNotNull(permissionsGrant.revokedAt),
      ),
    );
}
