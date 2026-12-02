import { and, eq, inArray } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { sortConditionsOf } from "../../../shared/database/sortConditionsOf.ts";
import type { GrantListFilters } from "../interfaces/GrantListFilters.ts";
import type { GrantRow } from "../interfaces/GrantRow.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";
import { grantSortColumns } from "./grantSortColumns.ts";

/** A condition that the column is one of the values; none filters nothing. */
function anyOf(column: Parameters<typeof inArray>[0], values: readonly string[]) {
  return values.length > 0 ? inArray(column, [...values]) : undefined;
}

/**
 * Reads the grants of the transaction's tenant that match the filters, in
 * the sort order, starting after the cursor (keyset pagination).
 */
export async function listGrantRows(
  transaction: TenantTransaction,
  input: GrantListFilters,
): Promise<GrantRow[]> {
  const { after, orderBy } = sortConditionsOf(input, grantSortColumns, ["createdAt"]);
  return transaction.database
    .select()
    .from(permissionsGrant)
    .where(
      and(
        eq(permissionsGrant.tenantId, transaction.tenantId),
        anyOf(permissionsGrant.serverId, input.serverIds),
        anyOf(permissionsGrant.toolId, input.toolIds),
        anyOf(permissionsGrant.subjectId, input.subjectIds),
        anyOf(permissionsGrant.access, input.accesses),
        after,
      ),
    )
    .orderBy(...orderBy)
    .limit(input.limit);
}
