import { and, eq, ilike, or } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { likePatternOf } from "../../../repositories/likePatternOf.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import type { IVirtualServerListFilters } from "../interfaces/IVirtualServerListFilters.ts";
import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";
import { virtualServerSortColumns } from "./virtualServerSortColumns.ts";

/**
 * Reads the virtual servers of the transaction's tenant that match the
 * search, in the sort order, starting after the cursor (keyset pagination).
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The search in name, slug and description, the sort order, the cursor and the most rows.
 * @returns Up to `limit` rows of the page, in the sort order.
 */
export async function listVirtualServerRows(
  transaction: ITenantTransaction,
  input: IVirtualServerListFilters,
): Promise<IVirtualServerRow[]> {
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
