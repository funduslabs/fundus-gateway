import { and, count, desc, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversServer } from "../../../tables/serversServer.ts";

/**
 * The blocked servers of the transaction's tenant: how many,
 * and the most recently changed, at most `limit`, by id and name. Their
 * status reasons are left out: they are free text and may name a person.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The most servers to list.
 * @returns The number of blocked servers and the listed ones, newest change first.
 */
export async function findBlockedServers(
  transaction: ITenantTransaction,
  input: { readonly limit: number },
): Promise<{
  readonly count: number;
  readonly servers: readonly { readonly id: string; readonly name: string }[];
}> {
  const blocked = and(eq(serversServer.tenantId, transaction.tenantId), eq(serversServer.status, "blocked"));
  const [total] = await transaction.database.select({ count: count() }).from(serversServer).where(blocked);
  const servers = await transaction.database
    .select({ id: serversServer.id, name: serversServer.name })
    .from(serversServer)
    .where(blocked)
    .orderBy(desc(serversServer.updatedAt), serversServer.id)
    .limit(input.limit);
  return { count: total?.count ?? 0, servers };
}
