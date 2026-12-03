import { and, count, eq, min, ne } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/**
 * Counts the re-identifications of the transaction's tenant that wait for
 * a decision someone other than their requester must take (`requested`,
 * ADR 0003 §3.2): those of other requesters than `userId`, with the oldest.
 */
export async function countDecidableReidentifications(
  transaction: TenantTransaction,
  input: { readonly userId: string },
): Promise<{ readonly count: number; readonly oldestCreatedAt: Date | null }> {
  const [row] = await transaction.database
    .select({ count: count(), oldestCreatedAt: min(reidentificationsRequest.createdAt) })
    .from(reidentificationsRequest)
    .where(
      and(
        eq(reidentificationsRequest.tenantId, transaction.tenantId),
        eq(reidentificationsRequest.status, "requested"),
        ne(reidentificationsRequest.requesterId, input.userId),
      ),
    );
  return { count: row?.count ?? 0, oldestCreatedAt: row?.oldestCreatedAt ?? null };
}
