import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IVirtualServerRow } from "../interfaces/IVirtualServerRow.ts";
import { virtualServersServer } from "../tables/virtualServersServer.ts";

/**
 * Finds a virtual server of the transaction's tenant by the slug of its MCP URL.
 *
 * @param transaction - The tenant transaction to read in.
 * @param slug - The slug in the virtual server's MCP URL.
 * @returns The virtual server's row, or undefined if the tenant has none with that slug.
 */
export async function findVirtualServerBySlug(
  transaction: ITenantTransaction,
  slug: string,
): Promise<IVirtualServerRow | undefined> {
  const [row] = await transaction.database
    .select()
    .from(virtualServersServer)
    .where(and(eq(virtualServersServer.tenantId, transaction.tenantId), eq(virtualServersServer.slug, slug)))
    .limit(1);
  return row;
}
