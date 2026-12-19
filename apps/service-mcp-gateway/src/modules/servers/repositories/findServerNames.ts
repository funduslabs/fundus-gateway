import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversServer } from "../../../tables/serversServer.ts";

/** The current names of the transaction's tenant's servers with the given ids, by id; a removed one is missing. */
export async function findServerNames(
  transaction: ITenantTransaction,
  serverIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  if (serverIds.length === 0) return new Map();
  const rows = await transaction.database
    .select({ id: serversServer.id, name: serversServer.name })
    .from(serversServer)
    .where(and(eq(serversServer.tenantId, transaction.tenantId), inArray(serversServer.id, [...serverIds])));
  return new Map(rows.map((row) => [row.id, row.name]));
}
