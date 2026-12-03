import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ConnectionRow } from "../interfaces/ConnectionRow.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/**
 * Connections of the transaction's tenant, locked until the transaction
 * ends, so a renewal running now finishes first: every one of a person,
 * or with `principalId` absent up to `limit` of anyone (the tenant purge).
 */
export function findConnectionsOf(
  transaction: TenantTransaction,
  input: { readonly principalId?: string; readonly limit: number },
): Promise<ConnectionRow[]> {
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
