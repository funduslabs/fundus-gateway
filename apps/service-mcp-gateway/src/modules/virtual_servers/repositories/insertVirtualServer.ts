import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { NewVirtualServer } from "../interfaces/NewVirtualServer.ts";
import type { VirtualServerRow } from "../interfaces/VirtualServerRow.ts";
import { virtualServersServer } from "../tables/virtualServersServer.ts";

/**
 * Inserts a virtual server of the transaction's tenant. Fails with
 * PostgreSQL's `unique_violation` on `virtual_servers_server_slug` when the
 * tenant has a virtual server with that slug, which rolls back the whole
 * transaction.
 */
export async function insertVirtualServer(
  transaction: TenantTransaction,
  virtualServer: NewVirtualServer,
): Promise<VirtualServerRow> {
  const [row] = await transaction.database
    .insert(virtualServersServer)
    .values({ ...virtualServer, tenantId: transaction.tenantId })
    .returning();
  if (row === undefined) throw new Error("The virtual server was not inserted.");
  return row;
}
