import { and, eq, inArray, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ReidentificationChanges } from "../interfaces/ReidentificationChanges.ts";
import type { ReidentificationRow } from "../interfaces/ReidentificationRow.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/**
 * Changes a re-identification of the transaction's tenant only while its
 * status is one of `from`, and sets its deadline (`dueAt`) or, when it
 * becomes final (`null`), deletes it. Returns the changed row, or
 * `undefined` when its status was another, and then changes nothing.
 */
export async function updateReidentification(
  transaction: TenantTransaction,
  input: {
    readonly reidentificationId: string;
    readonly from: readonly string[];
    readonly changes: ReidentificationChanges;
    readonly dueAt: Date | null;
  },
): Promise<ReidentificationRow | undefined> {
  const { tenantId, database } = transaction;
  const [row] = await database
    .update(reidentificationsRequest)
    .set({ ...input.changes, updatedAt: sql`now()` })
    .where(
      and(
        eq(reidentificationsRequest.tenantId, tenantId),
        eq(reidentificationsRequest.id, input.reidentificationId),
        inArray(reidentificationsRequest.status, [...input.from]),
      ),
    )
    .returning();
  if (row === undefined) return undefined;
  const deadline = and(
    eq(reidentificationsDeadline.tenantId, tenantId),
    eq(reidentificationsDeadline.reidentificationId, row.id),
  );
  if (input.dueAt === null) await database.delete(reidentificationsDeadline).where(deadline);
  else await database.update(reidentificationsDeadline).set({ dueAt: input.dueAt }).where(deadline);
  return row;
}
