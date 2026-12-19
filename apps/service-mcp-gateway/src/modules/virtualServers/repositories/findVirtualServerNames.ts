import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";

/**
 * The current names of the transaction's tenant's virtual servers with the given ids, by id; a deleted one is missing.
 *
 * @param transaction - The tenant transaction to read in.
 * @param virtualServerIds - The IDs of the virtual servers; none reads nothing.
 * @returns The name of each virtual server found, keyed by its ID.
 */
export async function findVirtualServerNames(
  transaction: ITenantTransaction,
  virtualServerIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  if (virtualServerIds.length === 0) return new Map();
  const rows = await transaction.database
    .select({ id: virtualServersServer.id, name: virtualServersServer.name })
    .from(virtualServersServer)
    .where(
      and(
        eq(virtualServersServer.tenantId, transaction.tenantId),
        inArray(virtualServersServer.id, [...virtualServerIds]),
      ),
    );
  return new Map(rows.map((row) => [row.id, row.name]));
}
