import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { serversServer } from "../../../tables/serversServer.ts";

/**
 * Deletes a server of the transaction's tenant; its tools go with it (foreign key `on delete cascade`).
 *
 * @param transaction - The tenant transaction to delete in.
 * @param serverId - The ID of the server; an unknown one deletes nothing.
 */
export async function deleteServerRow(transaction: ITenantTransaction, serverId: string): Promise<void> {
  await transaction.database
    .delete(serversServer)
    .where(and(eq(serversServer.tenantId, transaction.tenantId), eq(serversServer.id, serverId)));
}
