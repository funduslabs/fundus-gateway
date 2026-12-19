import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/**
 * The open (`pending`) request of a subject of the transaction's tenant, locked until the transaction ends.
 *
 * @param transaction - The tenant transaction to read in.
 * @param subject - The type and ID of the subject the request is about.
 * @returns The open request's row, or undefined if the subject has none.
 */
export async function findOpenApproval(
  transaction: ITenantTransaction,
  subject: { readonly type: string; readonly id: string },
): Promise<IApprovalRow | undefined> {
  const [row] = await transaction.database
    .select()
    .from(approvalsRequest)
    .where(
      and(
        eq(approvalsRequest.tenantId, transaction.tenantId),
        eq(approvalsRequest.subjectType, subject.type),
        eq(approvalsRequest.subjectId, subject.id),
        eq(approvalsRequest.status, "pending"),
      ),
    )
    .limit(1)
    .for("update");
  return row;
}
