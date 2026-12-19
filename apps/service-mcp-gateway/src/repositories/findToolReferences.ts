import { and, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IToolReference } from "../interfaces/IToolReference.ts";
import { serversServer } from "../tables/serversServer.ts";
import { serversTool } from "../tables/serversTool.ts";

/** The servers under an alias: `FOR SHARE OF` names a table without its schema. */
const server = alias(serversServer, "server");

/**
 * The stored tools of the transaction's tenant among `toolIds`, each with
 * its server's status. An id that is not one of them (unknown, removed or
 * of another tenant) has no entry. The ids are bound as one array, so any
 * number fits in one query. With `shouldLock`, their servers stay share-locked
 * until the transaction ends, so a status change, a new URL or a removal
 * waits for a write that decided on what is read here.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The IDs of the tools and whether to share-lock their servers.
 * @returns Each found tool's ID, server ID, name, exposed name and server status, ordered by server and tool.
 */
export async function findToolReferences(
  transaction: ITenantTransaction,
  input: { readonly toolIds: readonly string[]; readonly shouldLock?: boolean },
): Promise<IToolReference[]> {
  if (input.toolIds.length === 0) return [];
  const query = () =>
    transaction.database
      .select({
        toolId: serversTool.id,
        serverId: serversTool.serverId,
        name: serversTool.name,
        exposedName: serversTool.exposedName,
        serverStatus: server.status,
      })
      .from(serversTool)
      .innerJoin(server, and(eq(server.tenantId, serversTool.tenantId), eq(server.id, serversTool.serverId)))
      .where(
        and(
          eq(serversTool.tenantId, transaction.tenantId),
          sql`${serversTool.id} = any(${sql.param([...input.toolIds])}::text[])`,
        ),
      )
      // A stable order, so concurrent writers lock the servers in the same order.
      .orderBy(server.id, serversTool.id);
  if (input.shouldLock !== true) return query();
  // After waiting for a lock, PostgreSQL rechecks only the locked server row,
  // not the joined tool row; a second statement reads both as committed now,
  // and the held locks keep the servers and their tools from changing.
  await query().for("share", { of: server });
  return query();
}
