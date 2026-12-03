import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { connectionsAuthorization } from "../tables/connectionsAuthorization.ts";

/** Deletes the authorizations a person started in the transaction's tenant and has not completed; returns how many. */
export async function deleteAuthorizationsOf(
  transaction: TenantTransaction,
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
