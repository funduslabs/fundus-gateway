import { and, eq, inArray } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { virtualServersServer } from "../tables/virtualServersServer.ts";

/** The current names of the transaction's tenant's virtual servers with the given ids, by id; a deleted one is missing. */
export async function findVirtualServerNames(
  transaction: TenantTransaction,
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
