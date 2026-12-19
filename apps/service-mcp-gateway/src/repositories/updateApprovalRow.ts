import type { IResult } from "@fundusstack/core";
import { rowOf } from "./rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import type { ApprovalRequest } from "@fundusstack/approvals";
import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalChangesOf } from "../services/approvalChangesOf.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/** Writes a decided or withdrawn request of the transaction's tenant and returns the changed row. */
export async function updateApprovalRow(
  transaction: ITenantTransaction,
  request: ApprovalRequest,
): Promise<IResult<IApprovalRow, RequestError>> {
  return rowOf(
    await transaction.database
      .update(approvalsRequest)
      .set({ ...approvalChangesOf(request), updatedAt: sql`now()` })
      .where(and(eq(approvalsRequest.tenantId, transaction.tenantId), eq(approvalsRequest.id, request.id)))
      .returning(),
    `The approval ${request.id} was not updated.`,
  );
}
