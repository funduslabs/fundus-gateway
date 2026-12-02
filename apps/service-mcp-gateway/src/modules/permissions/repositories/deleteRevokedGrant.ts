import { and, eq, isNotNull } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";

/** Deletes a grant of the transaction's tenant if it is revoked. */
export async function deleteRevokedGrant(
  transaction: TenantTransaction,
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
