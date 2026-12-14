import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";

/** Deletes a connection of the transaction's tenant. */
export async function deleteConnectionRow(transaction: TenantTransaction, id: string): Promise<void> {
  await transaction.database
    .delete(connectionsConnection)
    .where(and(eq(connectionsConnection.tenantId, transaction.tenantId), eq(connectionsConnection.id, id)));
}
