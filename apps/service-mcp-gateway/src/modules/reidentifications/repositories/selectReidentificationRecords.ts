import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/**
 * The select of re-identifications with their deadline, for
 * `findReidentification` and `listReidentificationRecords` to filter.
 */
export function selectReidentificationRecords(transaction: TenantTransaction) {
  return transaction.database
    .select({ reidentification: reidentificationsRequest, dueAt: reidentificationsDeadline.dueAt })
    .from(reidentificationsRequest)
    .leftJoin(
      reidentificationsDeadline,
      and(
        eq(reidentificationsDeadline.tenantId, reidentificationsRequest.tenantId),
        eq(reidentificationsDeadline.reidentificationId, reidentificationsRequest.id),
      ),
    );
}
