import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IReidentificationRecord } from "../interfaces/IReidentificationRecord.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";
import { selectReidentificationRecords } from "./selectReidentificationRecords.ts";

/**
 * Finds a re-identification of the transaction's tenant with its deadline.
 * With `lock: "update"`, the re-identification stays locked until the
 * transaction ends, so two decisions, reveals or closings never act on the
 * same version; with `lock: "share"`, a reader waits for a change in
 * progress, so it never pairs a request with an approval of another
 * moment (every change locks the request first).
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The re-identification's ID and, optionally, the lock to take on its row.
 * @returns The re-identification with its due time, or undefined if the tenant has no such re-identification.
 */
export async function findReidentification(
  transaction: ITenantTransaction,
  input: { readonly reidentificationId: string; readonly lock?: "update" | "share" },
): Promise<IReidentificationRecord | undefined> {
  const where = and(
    eq(reidentificationsRequest.tenantId, transaction.tenantId),
    eq(reidentificationsRequest.id, input.reidentificationId),
  );
  if (input.lock !== undefined) {
    // Locked on its own: `FOR UPDATE OF` does not take the schema-qualified name of the join.
    await transaction.database
      .select({ id: reidentificationsRequest.id })
      .from(reidentificationsRequest)
      .where(where)
      .for(input.lock);
  }
  const [row] = await selectReidentificationRecords(transaction, { where, limit: 1 });
  return row;
}
