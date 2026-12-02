import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/** The open (`pending`) request of a subject of the transaction's tenant, locked until the transaction ends. */
export async function findOpenApproval(
  transaction: TenantTransaction,
  subject: { readonly type: string; readonly id: string },
): Promise<ApprovalRow | undefined> {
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
