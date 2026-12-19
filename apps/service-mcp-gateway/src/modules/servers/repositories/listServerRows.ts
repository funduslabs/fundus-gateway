import { and, eq, ilike, inArray, or } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { likePatternOf } from "../../../repositories/likePatternOf.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import type { IServerListFilters } from "../interfaces/IServerListFilters.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serversServer } from "../../../tables/serversServer.ts";
import { serverSortColumns } from "./serverSortColumns.ts";

/**
 * Reads the servers of the transaction's tenant that match the filters, in
 * the sort order, starting after the cursor (keyset pagination).
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The page's limit, sort and cursor with the status, owner and search filters.
 * @returns At most `limit` server rows in the sort order.
 */
export async function listServerRows(
  transaction: ITenantTransaction,
  input: IServerListFilters,
): Promise<IServerRow[]> {
  const { after, orderBy } = sortConditionsOf(input, serverSortColumns, ["createdAt"]);
  const pattern = input.search === undefined ? undefined : likePatternOf(input.search);
  return transaction.database
    .select()
    .from(serversServer)
    .where(
      and(
        eq(serversServer.tenantId, transaction.tenantId),
        input.statuses.length > 0 ? inArray(serversServer.status, [...input.statuses]) : undefined,
        input.ownerIds.length > 0 ? inArray(serversServer.ownerId, [...input.ownerIds]) : undefined,
        pattern === undefined
          ? undefined
          : or(
              ilike(serversServer.name, pattern),
              ilike(serversServer.description, pattern),
              ilike(serversServer.prefix, pattern),
            ),
        after,
      ),
    )
    .orderBy(...orderBy)
    .limit(input.limit);
}
