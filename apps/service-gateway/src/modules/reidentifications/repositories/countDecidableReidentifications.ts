import { and, count, eq, gt, min, ne, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/**
 * Counts the re-identifications of the transaction's tenant that wait for
 * a decision someone other than their requester must take (`requested`): those of other requesters than `userId` whose deadline
 * has not passed, with the oldest. One past its deadline can no longer be
 * decided, even before the sweeper closes it.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The ID of the user who would decide, whose own requests are left out.
 * @returns The number of decidable requests and the creation time of the oldest, null when there is none.
 */
export async function countDecidableReidentifications(
  transaction: ITenantTransaction,
  input: { readonly userId: string },
): Promise<{ readonly count: number; readonly oldestCreatedAt: Date | null }> {
  const [row] = await transaction.database
    .select({ count: count(), oldestCreatedAt: min(reidentificationsRequest.createdAt) })
    .from(reidentificationsRequest)
    .innerJoin(
      reidentificationsDeadline,
      and(
        eq(reidentificationsDeadline.tenantId, reidentificationsRequest.tenantId),
        eq(reidentificationsDeadline.reidentificationId, reidentificationsRequest.id),
      ),
    )
    .where(
      and(
        eq(reidentificationsRequest.tenantId, transaction.tenantId),
        gt(reidentificationsDeadline.dueAt, sql`now()`),
        eq(reidentificationsRequest.status, "requested"),
        ne(reidentificationsRequest.requesterId, input.userId),
      ),
    );
  return { count: row?.count ?? 0, oldestCreatedAt: row?.oldestCreatedAt ?? null };
}
