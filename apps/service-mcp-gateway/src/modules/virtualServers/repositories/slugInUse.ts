import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";

/** Whether a virtual server of the transaction's tenant has the slug. */
export async function slugInUse(transaction: ITenantTransaction, slug: string): Promise<boolean> {
  const rows = await transaction.database
    .select({ id: virtualServersServer.id })
    .from(virtualServersServer)
    .where(and(eq(virtualServersServer.tenantId, transaction.tenantId), eq(virtualServersServer.slug, slug)))
    .limit(1);
  return rows.length === 1;
}
