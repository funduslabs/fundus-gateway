import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IConnectionRow } from "../../../interfaces/IConnectionRow.ts";
import { connectionsConnection } from "../../../tables/connectionsConnection.ts";

/**
 * Connections of the transaction's tenant, locked until the transaction
 * ends, so a renewal running now finishes first: every one of a person,
 * or with `principalId` absent up to `limit` of anyone (the tenant purge).
 *
 * @param transaction - The tenant transaction to read and lock in.
 * @param input - The person's ID, if any, and the most rows to return.
 * @returns The locked connection rows, ordered by ID.
 */
export function findConnectionsOf(
  transaction: ITenantTransaction,
  input: { readonly principalId?: string; readonly limit: number },
): Promise<IConnectionRow[]> {
  return transaction.database
    .select()
    .from(connectionsConnection)
    .where(
      and(
        eq(connectionsConnection.tenantId, transaction.tenantId),
        ...(input.principalId === undefined
          ? []
          : [eq(connectionsConnection.principalId, input.principalId)]),
      ),
    )
    .orderBy(connectionsConnection.id)
    .limit(input.limit)
    .for("update");
}
