import type { IResult } from "@fundusstack/core";
import { rowOf } from "./rowOf.ts";
import type { IRequestError } from "@fundusstack/server";
import type { IApprovalRequest } from "@fundusstack/approvals";
import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalChangesOf } from "../services/approvalChangesOf.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/**
 * Writes a decided or withdrawn request of the transaction's tenant and returns the changed row.
 *
 * @param transaction - The tenant transaction to write in.
 * @param request - The request of `@fundusstack/approvals` as it is after the decision or withdrawal.
 * @returns The changed row, or `internal` when no row was updated.
 */
export async function updateApprovalRow(
  transaction: ITenantTransaction,
  request: IApprovalRequest,
): Promise<IResult<IApprovalRow, IRequestError>> {
  return rowOf(
    await transaction.database
      .update(approvalsRequest)
      .set({ ...approvalChangesOf(request), updatedAt: sql`now()` })
      .where(and(eq(approvalsRequest.tenantId, transaction.tenantId), eq(approvalsRequest.id, request.id)))
      .returning(),
    `The approval ${request.id} was not updated.`,
  );
}
