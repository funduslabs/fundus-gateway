import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { GrantRow } from "../interfaces/GrantRow.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";

/**
 * Finds a grant of the transaction's tenant. With `lock`, the row stays
 * locked until the transaction ends, so two revocations do not both revoke.
 */
export async function findGrant(
  transaction: TenantTransaction,
  input: { readonly permissionId: string; readonly lock?: boolean },
): Promise<GrantRow | undefined> {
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
