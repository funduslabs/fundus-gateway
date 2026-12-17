import type { IResult } from "@fundusstack/core";
import { rowOf } from "../../../shared/database/rowOf.ts";
import type { RequestError } from "@fundusstack/server";
import type { ApprovalRequest } from "@fundusstack/approvals";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import type { ApprovalSnapshot } from "../interfaces/ApprovalSnapshot.ts";
import { approvalChangesOf } from "../mappers/approvalChangesOf.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/**
 * Inserts a new approval request of the transaction's tenant. Fails with
 * PostgreSQL's `unique_violation` on `approvals_request_open` when the
 * subject has an open request already.
 */
export async function insertApproval(
  transaction: TenantTransaction,
  input: {
    readonly request: ApprovalRequest;
    readonly snapshot: ApprovalSnapshot;
    readonly warnings: readonly string[];
  },
): Promise<IResult<ApprovalRow, RequestError>> {
  const { request } = input;
  return rowOf(
    await transaction.database
      .insert(approvalsRequest)
      .values({
        tenantId: transaction.tenantId,
        id: request.id,
        subjectType: request.subject.type,
        subjectId: request.subject.id,
        requesterType: request.requester.type,
        requesterId: request.requester.id,
        reason: request.reason,
        policy: request.policy,
        snapshot: input.snapshot,
        warnings: [...input.warnings],
        createdAt: new Date(request.createdAt),
        expiresAt: request.expiresAt === undefined ? null : new Date(request.expiresAt),
        ...approvalChangesOf(request),
      })
      .returning(),
    "The approval was not inserted.",
  );
}
