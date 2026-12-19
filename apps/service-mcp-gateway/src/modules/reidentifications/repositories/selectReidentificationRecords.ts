import { and, eq, type SQL } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IReidentificationRecord } from "../interfaces/IReidentificationRecord.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/**
 * The select of re-identifications with their deadline, for
 * `findReidentification`: those that match `where`, at most `limit`.
 */
export async function selectReidentificationRecords(
  transaction: ITenantTransaction,
  input: { readonly where: SQL | undefined; readonly limit: number },
): Promise<IReidentificationRecord[]> {
  return transaction.database
    .select({ reidentification: reidentificationsRequest, dueAt: reidentificationsDeadline.dueAt })
    .from(reidentificationsRequest)
    .leftJoin(
      reidentificationsDeadline,
      and(
        eq(reidentificationsDeadline.tenantId, reidentificationsRequest.tenantId),
        eq(reidentificationsDeadline.reidentificationId, reidentificationsRequest.id),
      ),
    )
    .where(input.where)
    .limit(input.limit);
}
