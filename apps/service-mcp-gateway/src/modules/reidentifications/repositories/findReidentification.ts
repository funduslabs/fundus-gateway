import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ReidentificationRecord } from "../interfaces/ReidentificationRecord.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";
import { selectReidentificationRecords } from "./selectReidentificationRecords.ts";

/**
 * Finds a re-identification of the transaction's tenant with its deadline.
 * With `lock: "update"`, the re-identification stays locked until the
 * transaction ends, so two decisions, reveals or closings never act on the
 * same version; with `lock: "share"`, a reader waits for a change in
 * progress, so it never pairs a request with an approval of another
 * moment (every change locks the request first).
 */
export async function findReidentification(
  transaction: TenantTransaction,
  input: { readonly reidentificationId: string; readonly lock?: "update" | "share" },
): Promise<ReidentificationRecord | undefined> {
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
  const [row] = await selectReidentificationRecords(transaction).where(where).limit(1);
  return row;
}
