import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { NewServer } from "../interfaces/NewServer.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { serversServer } from "../tables/serversServer.ts";

/**
 * Inserts a server of the transaction's tenant. Fails with PostgreSQL's
 * `unique_violation` on `servers_server_prefix` when the tenant has a
 * server with that prefix, which rolls back the whole transaction.
 */
export async function insertServer(transaction: TenantTransaction, server: NewServer): Promise<ServerRow> {
  const [row] = await transaction.database
    .insert(serversServer)
    .values({ ...server, tenantId: transaction.tenantId })
    .returning();
  if (row === undefined) throw new Error("The server was not inserted.");
  return row;
}
