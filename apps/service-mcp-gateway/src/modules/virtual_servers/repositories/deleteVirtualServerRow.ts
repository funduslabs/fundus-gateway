import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { virtualServersServer } from "../tables/virtualServersServer.ts";

/** Deletes a virtual server of the transaction's tenant; its tools go with it (foreign key `on delete cascade`). */
export async function deleteVirtualServerRow(
  transaction: TenantTransaction,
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
