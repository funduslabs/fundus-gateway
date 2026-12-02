import { and, eq, isNotNull } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";

/**
 * Deletes a revoked grant of the transaction's tenant and returns its
 * server; `undefined` when there is none (deleted already, or not revoked).
 */
export async function deleteRevokedGrant(
  transaction: TenantTransaction,
  permissionId: string,
): Promise<string | undefined> {
  const [row] = await transaction.database
    .delete(permissionsGrant)
    .where(
      and(
        eq(permissionsGrant.tenantId, transaction.tenantId),
        eq(permissionsGrant.id, permissionId),
        isNotNull(permissionsGrant.revokedAt),
      ),
    )
    .returning({ serverId: permissionsGrant.serverId });
  return row?.serverId;
}
