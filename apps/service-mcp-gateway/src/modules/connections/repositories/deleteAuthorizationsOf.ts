import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { connectionsAuthorization } from "../tables/connectionsAuthorization.ts";

/**
 * Deletes the authorizations a person started in the transaction's tenant and has not completed; returns how many.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param principalId - The ID of the person whose authorizations go.
 * @returns The number of deleted authorizations.
 */
export async function deleteAuthorizationsOf(
  transaction: ITenantTransaction,
  principalId: string,
): Promise<number> {
  const rows = await transaction.database
    .delete(connectionsAuthorization)
    .where(
      and(
        eq(connectionsAuthorization.tenantId, transaction.tenantId),
        eq(connectionsAuthorization.principalId, principalId),
      ),
    )
    .returning({ id: connectionsAuthorization.id });
  return rows.length;
}
