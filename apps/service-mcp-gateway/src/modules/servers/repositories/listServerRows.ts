import { and, eq, ilike, inArray, or } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { sortConditionsOf } from "../../../shared/database/sortConditionsOf.ts";
import type { ServerListFilters } from "../interfaces/ServerListFilters.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { serversServer } from "../tables/serversServer.ts";
import { serverSortColumns } from "./serverSortColumns.ts";

/** `%` and `_` match literally in a search, and so does the escape character. */
function likePatternOf(text: string): string {
  return `%${text.replaceAll(/[\\%_]/gu, (character) => `\\${character}`)}%`;
}

/**
 * Reads the servers of the transaction's tenant that match the filters, in
 * the sort order, starting after the cursor (keyset pagination).
 */
export async function listServerRows(
  transaction: TenantTransaction,
  input: ServerListFilters,
): Promise<ServerRow[]> {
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
