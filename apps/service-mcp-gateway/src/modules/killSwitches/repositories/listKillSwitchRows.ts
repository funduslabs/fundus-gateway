import { and, eq, inArray, isNotNull, isNull, or, type SQL } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import type { IKillSwitchListFilters } from "../interfaces/IKillSwitchListFilters.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { killSwitchesSwitch } from "../../../tables/killSwitchesSwitch.ts";
import { killSwitchSortColumns } from "./killSwitchSortColumns.ts";

/** The condition of each status on the release columns. */
const STATUS_CONDITIONS: Readonly<Record<string, SQL | undefined>> = {
  active: isNull(killSwitchesSwitch.releasedAt),
  releasing: and(isNotNull(killSwitchesSwitch.releasedAt), isNull(killSwitchesSwitch.releaseAppliedAt)),
  released: isNotNull(killSwitchesSwitch.releaseAppliedAt),
};

/** A condition that the column is one of the values; none filters nothing. */
function anyOf(column: Parameters<typeof inArray>[0], values: readonly string[]) {
  return values.length > 0 ? inArray(column, [...values]) : undefined;
}

/**
 * Reads the kill switches of the transaction's tenant that match the
 * filters, in the sort order, starting after the cursor (keyset
 * pagination).
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The sort, cursor and limit, and the statuses, scopes, servers, tools and people to filter by.
 * @returns At most `limit` kill switch rows; an empty filter list filters nothing.
 */
export async function listKillSwitchRows(
  transaction: ITenantTransaction,
  input: IKillSwitchListFilters,
): Promise<IKillSwitchRow[]> {
  const { after, orderBy } = sortConditionsOf(input, killSwitchSortColumns, ["triggeredAt"]);
  return transaction.database
    .select()
    .from(killSwitchesSwitch)
    .where(
      and(
        eq(killSwitchesSwitch.tenantId, transaction.tenantId),
        input.statuses.length > 0
          ? or(...input.statuses.map((status) => STATUS_CONDITIONS[status]))
          : undefined,
        anyOf(killSwitchesSwitch.scope, input.scopes),
        anyOf(killSwitchesSwitch.serverId, input.serverIds),
        anyOf(killSwitchesSwitch.toolId, input.toolIds),
        anyOf(killSwitchesSwitch.personId, input.personIds),
        after,
      ),
    )
    .orderBy(...orderBy)
    .limit(input.limit);
}
