import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { GrantRow } from "../interfaces/GrantRow.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";

/** Every grant of the transaction's tenant to one subject, also revoking ones, locked until the transaction ends. */
export async function findGrantsOfSubject(
  transaction: TenantTransaction,
  input: { readonly subjectType: string; readonly subjectId: string },
): Promise<GrantRow[]> {
  return transaction.database
    .select()
    .from(permissionsGrant)
    .where(
      and(
        eq(permissionsGrant.tenantId, transaction.tenantId),
        eq(permissionsGrant.subjectType, input.subjectType),
        eq(permissionsGrant.subjectId, input.subjectId),
      ),
    )
    .orderBy(permissionsGrant.id)
    .for("update");
}
