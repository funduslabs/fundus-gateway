import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import type { INewGrant } from "../interfaces/INewGrant.ts";
import { permissionsGrant } from "../../../tables/permissionsGrant.ts";

/**
 * Inserts grants of the transaction's tenant and returns the ones that
 * were new: a relationship granted already (also one being revoked) keeps
 * its row and is left out.
 */
export async function insertNewGrants(
  transaction: ITenantTransaction,
  grants: readonly INewGrant[],
): Promise<IGrantRow[]> {
  if (grants.length === 0) return [];
  return transaction.database
    .insert(permissionsGrant)
    .values(grants.map((grant) => ({ ...grant, tenantId: transaction.tenantId })))
    .onConflictDoNothing()
    .returning();
}
