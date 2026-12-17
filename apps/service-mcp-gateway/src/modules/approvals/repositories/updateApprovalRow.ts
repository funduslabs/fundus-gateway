import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../shared/database/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import type { ApprovalRequest } from "@fundusstack/approvals";
import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import { approvalChangesOf } from "../mappers/approvalChangesOf.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/** Writes a decided or withdrawn request of the transaction's tenant and returns the changed row. */
export async function updateApprovalRow(
  transaction: TenantTransaction,
  request: ApprovalRequest,
): Promise<IResult<ApprovalRow, RequestError>> {
  return rowOf(
    await transaction.database
      .update(approvalsRequest)
      .set({ ...approvalChangesOf(request), updatedAt: sql`now()` })
      .where(and(eq(approvalsRequest.tenantId, transaction.tenantId), eq(approvalsRequest.id, request.id)))
      .returning(),
    `The approval ${request.id} was not updated.`,
  );
}
