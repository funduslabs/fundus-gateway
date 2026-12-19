import { and, eq, getTableColumns, ilike, or, sql, type SQL } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import { virtualServersServer } from "../../../tables/virtualServersServer.ts";
import type { ICatalogListFilters } from "../interfaces/ICatalogListFilters.ts";
import type { ICatalogSearch } from "../interfaces/ICatalogSearch.ts";
import type { ICatalogVirtualServerRow } from "../interfaces/ICatalogVirtualServerRow.ts";
import { catalogSortColumns } from "./catalogSortColumns.ts";
import { catalogToolMatches } from "./catalogToolMatches.ts";
import { hasCatalogTool } from "./hasCatalogTool.ts";

/** Whether the virtual server's own name, slug or description matches the search. */
function virtualServerMatches(search: ICatalogSearch): SQL {
  // `(… or …)`, as `or` builds it; `or` itself is typed as possibly undefined.
  const conditions = [
    ilike(virtualServersServer.name, search.pattern),
    ilike(virtualServersServer.slug, search.pattern),
    ilike(virtualServersServer.description, search.pattern),
  ];
  return sql`(${sql.join(conditions, sql` or `)})`;
}

/**
 * Reads the virtual servers of the transaction's tenant that have at least
 * one tool in the catalog, in the sort order, starting after the cursor
 * (keyset pagination). With a search, a virtual server matches by its
 * name, slug or description, or by one of its catalog tools.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The page request and the search, if any.
 * @returns At most `limit` rows, each with whether the virtual server itself matches the search.
 */
export async function listCatalogVirtualServerRows(
  transaction: ITenantTransaction,
  input: ICatalogListFilters,
): Promise<ICatalogVirtualServerRow[]> {
  const { after, orderBy } = sortConditionsOf(input, catalogSortColumns, []);
  const { search } = input;
  return transaction.database
    .select({
      ...getTableColumns(virtualServersServer),
      isMatching: search === undefined ? sql<boolean>`true` : sql<boolean>`${virtualServerMatches(search)}`,
    })
    .from(virtualServersServer)
    .where(
      and(
        eq(virtualServersServer.tenantId, transaction.tenantId),
        search === undefined
          ? hasCatalogTool(transaction)
          : or(
              and(virtualServerMatches(search), hasCatalogTool(transaction)),
              hasCatalogTool(transaction, catalogToolMatches(search)),
            ),
        after,
      ),
    )
    .orderBy(...orderBy)
    .limit(input.limit);
}
