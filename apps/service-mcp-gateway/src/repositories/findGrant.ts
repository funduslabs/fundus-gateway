import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IGrantRow } from "../interfaces/IGrantRow.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";

/**
 * Finds a grant of the transaction's tenant. With `lock`, the row stays
 * locked until the transaction ends, so two revocations do not both revoke.
 */
export async function findGrant(
  transaction: ITenantTransaction,
  input: { readonly permissionId: string; readonly lock?: boolean },
): Promise<IGrantRow | undefined> {
  const query = transaction.database
    .select()
    .from(permissionsGrant)
    .where(
      and(eq(permissionsGrant.tenantId, transaction.tenantId), eq(permissionsGrant.id, input.permissionId)),
    )
    .limit(1);
  const [row] = input.lock === true ? await query.for("update") : await query;
  return row;
}
