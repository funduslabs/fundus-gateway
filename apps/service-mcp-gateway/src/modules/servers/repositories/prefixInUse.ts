import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversServer } from "../tables/serversServer.ts";

/** Whether a server of the transaction's tenant has the prefix. */
export async function prefixInUse(transaction: TenantTransaction, prefix: string): Promise<boolean> {
  const rows = await transaction.database
    .select({ id: serversServer.id })
    .from(serversServer)
    .where(and(eq(serversServer.tenantId, transaction.tenantId), eq(serversServer.prefix, prefix)))
    .limit(1);
  return rows.length === 1;
}
