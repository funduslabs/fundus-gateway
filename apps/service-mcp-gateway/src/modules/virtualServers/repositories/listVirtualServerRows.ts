import { and, eq, ilike, or } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { likePatternOf } from "../../../shared/database/likePatternOf.ts";
import { sortConditionsOf } from "../../../shared/database/sortConditionsOf.ts";
import type { VirtualServerListFilters } from "../interfaces/VirtualServerListFilters.ts";
import type { VirtualServerRow } from "../interfaces/VirtualServerRow.ts";
import { virtualServersServer } from "../tables/virtualServersServer.ts";
import { virtualServerSortColumns } from "./virtualServerSortColumns.ts";

/**
 * Reads the virtual servers of the transaction's tenant that match the
 * search, in the sort order, starting after the cursor (keyset pagination).
 */
export async function listVirtualServerRows(
  transaction: TenantTransaction,
  input: VirtualServerListFilters,
): Promise<VirtualServerRow[]> {
  const { after, orderBy } = sortConditionsOf(input, virtualServerSortColumns, ["createdAt"]);
  const pattern = input.search === undefined ? undefined : likePatternOf(input.search);
  return transaction.database
    .select()
    .from(virtualServersServer)
    .where(
      and(
        eq(virtualServersServer.tenantId, transaction.tenantId),
        pattern === undefined
          ? undefined
          : or(
              ilike(virtualServersServer.name, pattern),
              ilike(virtualServersServer.slug, pattern),
              ilike(virtualServersServer.description, pattern),
            ),
        after,
      ),
    )
    .orderBy(...orderBy)
    .limit(input.limit);
}
