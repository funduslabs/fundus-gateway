import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import { permissionsGrant } from "../../../tables/permissionsGrant.ts";

/**
 * Every grant of the transaction's tenant to one subject, also revoking ones, locked until the transaction ends.
 *
 * @param transaction - The tenant transaction to read and lock in.
 * @param input - The subject's type (user, service account or team) and ID.
 * @returns The subject's grants in the order of their IDs, empty when it has none.
 */
export async function findGrantsOfSubject(
  transaction: ITenantTransaction,
  input: { readonly subjectType: string; readonly subjectId: string },
): Promise<IGrantRow[]> {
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
