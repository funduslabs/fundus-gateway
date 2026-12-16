import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/**
 * Finds an approval request of the transaction's tenant. With `lock`, the
 * row stays locked until the transaction ends, so two decisions never
 * decide the same version (`@fundusstack/approvals`, "Usage").
 */
export async function findApproval(
  transaction: TenantTransaction,
  input: { readonly approvalId: string; readonly lock?: boolean },
): Promise<ApprovalRow | undefined> {
  const query = transaction.database
    .select()
    .from(approvalsRequest)
    .where(
      and(eq(approvalsRequest.tenantId, transaction.tenantId), eq(approvalsRequest.id, input.approvalId)),
    )
    .limit(1);
  const [row] = input.lock === true ? await query.for("update") : await query;
  return row;
}
