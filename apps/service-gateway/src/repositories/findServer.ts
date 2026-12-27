import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IServerRow } from "../interfaces/IServerRow.ts";
import { serversServer } from "../tables/serversServer.ts";

/**
 * Finds a server of the transaction's tenant. With `shouldLock`, the row stays
 * locked until the transaction ends, so a change compares and writes the
 * same version.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The server's ID and whether to lock its row.
 * @returns The server's row, or undefined if the tenant has no such server.
 */
export async function findServer(
  transaction: ITenantTransaction,
  input: { readonly serverId: string; readonly shouldLock?: boolean },
): Promise<IServerRow | undefined> {
  const query = transaction.database
    .select()
    .from(serversServer)
    .where(and(eq(serversServer.tenantId, transaction.tenantId), eq(serversServer.id, input.serverId)))
    .limit(1);
  const [row] = input.shouldLock === true ? await query.for("update") : await query;
  return row;
}
