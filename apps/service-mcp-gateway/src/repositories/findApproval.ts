import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/**
 * Finds an approval request of the transaction's tenant. With `shouldLock`, the
 * row stays locked until the transaction ends, so two decisions never
 * decide the same version (`@fundusstack/server-sdk/approvals`, "Usage").
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The approval request's ID and whether to lock its row.
 * @returns The request's row, or undefined if the tenant has no such request.
 */
export async function findApproval(
  transaction: ITenantTransaction,
  input: { readonly approvalId: string; readonly shouldLock?: boolean },
): Promise<IApprovalRow | undefined> {
  const query = transaction.database
    .select()
    .from(approvalsRequest)
    .where(
      and(eq(approvalsRequest.tenantId, transaction.tenantId), eq(approvalsRequest.id, input.approvalId)),
    )
    .limit(1);
  const [row] = input.shouldLock === true ? await query.for("update") : await query;
  return row;
}
