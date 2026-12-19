import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IConnectionRow } from "../../../interfaces/IConnectionRow.ts";
import { connectionsConnection } from "../../../tables/connectionsConnection.ts";

/**
 * A connection of the transaction's tenant by its id, only when it is the
 * person's own. With `shouldLock`, the row stays locked until the transaction
 * ends, so a revocation waits for a running renewal and the other way round.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The connection's ID, the person's ID and whether to lock the row.
 * @returns The connection's row, or undefined if the tenant has no such connection of that person.
 */
export async function findOwnConnection(
  transaction: ITenantTransaction,
  input: { readonly connectionId: string; readonly principalId: string; readonly shouldLock?: boolean },
): Promise<IConnectionRow | undefined> {
  const query = transaction.database
    .select()
    .from(connectionsConnection)
    .where(
      and(
        eq(connectionsConnection.tenantId, transaction.tenantId),
        eq(connectionsConnection.id, input.connectionId),
        eq(connectionsConnection.principalId, input.principalId),
      ),
    )
    .limit(1);
  const [row] = input.shouldLock === true ? await query.for("update") : await query;
  return row;
}
