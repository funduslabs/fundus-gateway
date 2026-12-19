import { and, eq, inArray, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IReidentificationChanges } from "../interfaces/IReidentificationChanges.ts";
import type { IReidentificationRow } from "../interfaces/IReidentificationRow.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/**
 * Changes a re-identification of the transaction's tenant only while its
 * status is one of `from`, and sets its deadline (`dueAt`) or, when it
 * becomes final (`null`), deletes it. Returns the changed row, or
 * `undefined` when its status was another, and then changes nothing.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The re-identification's ID, the statuses it may have, the changes and the new due time.
 * @returns The changed row, or undefined if the re-identification is missing or in another status.
 */
export async function updateReidentification(
  transaction: ITenantTransaction,
  input: {
    readonly reidentificationId: string;
    readonly from: readonly string[];
    readonly changes: IReidentificationChanges;
    readonly dueAt: Date | null;
  },
): Promise<IReidentificationRow | undefined> {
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
