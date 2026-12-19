import { and, eq, getTableColumns, ilike, or, sql, type SQL } from "drizzle-orm";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import { virtualServersServer } from "../../virtualServers/tables/virtualServersServer.ts";
import type { CatalogListFilters } from "../interfaces/CatalogListFilters.ts";
import type { CatalogSearch } from "../interfaces/CatalogSearch.ts";
import type { CatalogVirtualServerRow } from "../interfaces/CatalogVirtualServerRow.ts";
import { catalogSortColumns } from "./catalogSortColumns.ts";
import { catalogToolMatches } from "./catalogToolMatches.ts";
import { hasCatalogTool } from "./hasCatalogTool.ts";

/** Whether the virtual server's own name, slug or description matches the search. */
function virtualServerMatches(search: CatalogSearch): SQL {
  return or(
    ilike(virtualServersServer.name, search.pattern),
    ilike(virtualServersServer.slug, search.pattern),
    ilike(virtualServersServer.description, search.pattern),
  ) as SQL;
}

/**
 * Reads the virtual servers of the transaction's tenant that have at least
 * one tool in the catalog, in the sort order, starting after the cursor
 * (keyset pagination). With a search, a virtual server matches by its
 * name, slug or description, or by one of its catalog tools.
 */
export async function listCatalogVirtualServerRows(
  transaction: TenantTransaction,
  input: CatalogListFilters,
): Promise<CatalogVirtualServerRow[]> {
  const { after, orderBy } = sortConditionsOf(input, catalogSortColumns, []);
  const { search } = input;
  return transaction.database
    .select({
      ...getTableColumns(virtualServersServer),
      matches: search === undefined ? sql<boolean>`true` : sql<boolean>`${virtualServerMatches(search)}`,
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
