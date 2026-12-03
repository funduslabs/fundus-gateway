import { and, eq, inArray } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { sortConditionsOf } from "../../../shared/database/sortConditionsOf.ts";
import type { ReidentificationListFilters } from "../interfaces/ReidentificationListFilters.ts";
import type { ReidentificationRecord } from "../interfaces/ReidentificationRecord.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";
import { reidentificationSortColumns } from "./reidentificationSortColumns.ts";

/**
 * Reads the re-identifications of the transaction's tenant that match the
 * filters, in the sort order, starting after the cursor (keyset
 * pagination), with their deadlines. The rows are read `FOR SHARE`, so a
 * change in progress is waited for and the caller's later reads of their
 * approvals belong to the same moment (every change locks the request first).
 */
export async function listReidentificationRecords(
  transaction: TenantTransaction,
  input: ReidentificationListFilters,
): Promise<ReidentificationRecord[]> {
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
