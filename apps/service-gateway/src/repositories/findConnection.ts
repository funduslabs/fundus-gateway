import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IConnectionRow } from "../interfaces/IConnectionRow.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/**
 * A person's connection to a server of the transaction's tenant. With
 * `shouldLock`, the row stays locked until the transaction ends, so refreshes of
 * one connection run one after the other.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The person's principal ID, the server's ID and whether to lock the row.
 * @returns The connection's row, or undefined if the person has no connection to the server.
 */
export async function findConnection(
  transaction: ITenantTransaction,
  input: { readonly principalId: string; readonly serverId: string; readonly shouldLock?: boolean },
): Promise<IConnectionRow | undefined> {
  const query = transaction.database
    .select()
    .from(connectionsConnection)
    .where(
      and(
        eq(connectionsConnection.tenantId, transaction.tenantId),
        eq(connectionsConnection.principalId, input.principalId),
        eq(connectionsConnection.serverId, input.serverId),
      ),
    )
    .limit(1);
  const [row] = input.shouldLock === true ? await query.for("update") : await query;
  return row;
}
