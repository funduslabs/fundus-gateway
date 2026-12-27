import type { IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "./rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApprovalRequest } from "@fundusstack/server-sdk/approvals";
import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalChangesOf } from "../services/approvalChangesOf.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/**
 * Writes a decided or withdrawn request of the transaction's tenant and returns the changed row.
 *
 * @param transaction - The tenant transaction to write in.
 * @param request - The request of `@fundusstack/server-sdk/approvals` as it is after the decision or withdrawal.
 * @param check - The findings, policy and warnings a decision was made with; without them the stored ones stay.
 * @returns The changed row, or `internal` when no row was updated.
 */
export async function updateApprovalRow(
  transaction: ITenantTransaction,
  request: IApprovalRequest,
  check?: Pick<IApprovalRow, "policy" | "warnings" | "findings">,
): Promise<IResult<IApprovalRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .update(approvalsRequest)
      .set({ ...approvalChangesOf(request), ...check, updatedAt: sql`now()` })
      .where(and(eq(approvalsRequest.tenantId, transaction.tenantId), eq(approvalsRequest.id, request.id)))
      .returning(),
    `The approval ${request.id} was not updated.`,
  );
}
