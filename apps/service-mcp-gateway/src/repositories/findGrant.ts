import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IGrantRow } from "../interfaces/IGrantRow.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";

/**
 * Finds a grant of the transaction's tenant. With `shouldLock`, the row stays
 * locked until the transaction ends, so two revocations do not both revoke.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The grant's ID and whether to lock its row.
 * @returns The grant's row, or undefined if the tenant has no such grant.
 */
export async function findGrant(
  transaction: ITenantTransaction,
  input: { readonly permissionId: string; readonly shouldLock?: boolean },
): Promise<IGrantRow | undefined> {
  const query = transaction.database
    .select()
    .from(permissionsGrant)
    .where(
      and(eq(permissionsGrant.tenantId, transaction.tenantId), eq(permissionsGrant.id, input.permissionId)),
    )
    .limit(1);
  const [row] = input.shouldLock === true ? await query.for("update") : await query;
  return row;
}
