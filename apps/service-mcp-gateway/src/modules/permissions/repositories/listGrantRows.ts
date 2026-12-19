import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import type { IGrantListFilters } from "../interfaces/IGrantListFilters.ts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import { permissionsGrant } from "../../../tables/permissionsGrant.ts";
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
  transaction: ITenantTransaction,
  input: IGrantListFilters,
): Promise<IGrantRow[]> {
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
