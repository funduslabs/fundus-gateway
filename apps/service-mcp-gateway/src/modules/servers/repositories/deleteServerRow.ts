import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversServer } from "../tables/serversServer.ts";

/** Deletes a server of the transaction's tenant; its tools go with it (foreign key `on delete cascade`). */
export async function deleteServerRow(transaction: TenantTransaction, serverId: string): Promise<void> {
  await transaction.database
    .delete(serversServer)
    .where(and(eq(serversServer.tenantId, transaction.tenantId), eq(serversServer.id, serverId)));
}
