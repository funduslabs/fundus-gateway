import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { sortConditionsOf } from "../../../repositories/sortConditionsOf.ts";
import type { IReidentificationListFilters } from "../interfaces/IReidentificationListFilters.ts";
import type { IReidentificationRecord } from "../interfaces/IReidentificationRecord.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";
import { reidentificationSortColumns } from "./reidentificationSortColumns.ts";

/**
 * Reads the re-identifications of the transaction's tenant that match the
 * filters, in the sort order, starting after the cursor (keyset
 * pagination), with their deadlines. The rows are read `FOR SHARE`, so a
 * change in progress is waited for and the caller's later reads of their
 * approvals belong to the same moment (every change locks the request first).
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The status filter (none filters nothing), the sort order, the cursor and the most rows.
 * @returns Up to `limit` re-identifications in the sort order, each with its due time or null once it is final.
 */
export async function listReidentificationRecords(
  transaction: ITenantTransaction,
  input: IReidentificationListFilters,
): Promise<IReidentificationRecord[]> {
  const { tenantId, database } = transaction;
  const { after, orderBy } = sortConditionsOf(input, reidentificationSortColumns, ["createdAt"]);
  const rows = await database
    .select()
    .from(reidentificationsRequest)
    .where(
      and(
        eq(reidentificationsRequest.tenantId, tenantId),
        input.statuses.length > 0 ? inArray(reidentificationsRequest.status, [...input.statuses]) : undefined,
        after,
      ),
    )
    .orderBy(...orderBy)
    .limit(input.limit)
    .for("share");
  const deadlines =
    rows.length === 0
      ? []
      : await database
          .select()
          .from(reidentificationsDeadline)
          .where(
            and(
              eq(reidentificationsDeadline.tenantId, tenantId),
              inArray(
                reidentificationsDeadline.reidentificationId,
                rows.map((row) => row.id),
              ),
            ),
          );
  return rows.map((reidentification) => ({
    reidentification,
    dueAt: deadlines.find((deadline) => deadline.reidentificationId === reidentification.id)?.dueAt ?? null,
  }));
}
