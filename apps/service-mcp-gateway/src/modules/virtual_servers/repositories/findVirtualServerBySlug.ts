import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { VirtualServerRow } from "../interfaces/VirtualServerRow.ts";
import { virtualServersServer } from "../tables/virtualServersServer.ts";

/** Finds a virtual server of the transaction's tenant by the slug of its MCP URL. */
export async function findVirtualServerBySlug(
  transaction: TenantTransaction,
  slug: string,
): Promise<VirtualServerRow | undefined> {
  const [row] = await transaction.database
    .select()
    .from(virtualServersServer)
    .where(and(eq(virtualServersServer.tenantId, transaction.tenantId), eq(virtualServersServer.slug, slug)))
    .limit(1);
  return row;
}
