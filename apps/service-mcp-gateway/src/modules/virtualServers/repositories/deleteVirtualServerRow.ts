import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";

/**
 * Deletes a virtual server of the transaction's tenant; its tools go with it (foreign key `on delete cascade`).
 *
 * @param transaction - The tenant transaction to delete in.
 * @param virtualServerId - The ID of the virtual server; a missing one deletes nothing.
 */
export async function deleteVirtualServerRow(
  transaction: ITenantTransaction,
  virtualServerId: string,
): Promise<void> {
  await transaction.database
    .delete(virtualServersServer)
    .where(
      and(
        eq(virtualServersServer.tenantId, transaction.tenantId),
        eq(virtualServersServer.id, virtualServerId),
      ),
    );
}
