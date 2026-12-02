import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { GrantRow } from "../interfaces/GrantRow.ts";
import type { NewGrant } from "../interfaces/NewGrant.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";

/**
 * Inserts grants of the transaction's tenant and returns the ones that
 * were new: a relationship granted already (also one being revoked) keeps
 * its row and is left out.
 */
export async function insertNewGrants(
  transaction: TenantTransaction,
  grants: readonly NewGrant[],
): Promise<GrantRow[]> {
  if (grants.length === 0) return [];
  return transaction.database
    .insert(permissionsGrant)
    .values(grants.map((grant) => ({ ...grant, tenantId: transaction.tenantId })))
    .onConflictDoNothing()
    .returning();
}
