import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { virtualServersServer } from "../tables/virtualServersServer.ts";

/** Whether a virtual server of the transaction's tenant has the slug. */
export async function slugInUse(transaction: TenantTransaction, slug: string): Promise<boolean> {
  const rows = await transaction.database
    .select({ id: virtualServersServer.id })
    .from(virtualServersServer)
    .where(and(eq(virtualServersServer.tenantId, transaction.tenantId), eq(virtualServersServer.slug, slug)))
    .limit(1);
  return rows.length === 1;
}
