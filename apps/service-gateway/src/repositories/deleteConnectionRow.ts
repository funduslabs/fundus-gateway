import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/**
 * Deletes a connection of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to write in.
 * @param id - The connection's ID; nothing happens if the tenant has no such connection.
 */
export async function deleteConnectionRow(transaction: ITenantTransaction, id: string): Promise<void> {
  await transaction.database
    .delete(connectionsConnection)
    .where(and(eq(connectionsConnection.tenantId, transaction.tenantId), eq(connectionsConnection.id, id)));
}
