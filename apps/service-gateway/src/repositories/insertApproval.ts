import type { IIdentifiedActor, IResult } from "@fundusstack/platform-sdk/core";
import { rowOf } from "./rowOf.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApprovalRequest } from "@fundusstack/server-sdk/approvals";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import type { IApprovalSnapshot } from "../interfaces/IApprovalSnapshot.ts";
import type { IDefinitionFinding } from "../interfaces/IDefinitionFinding.ts";
import { approvalChangesOf } from "../services/approvalChangesOf.ts";
import { approvalsRequest } from "../tables/approvalsRequest.ts";

/**
 * Inserts a new approval request of the transaction's tenant. Fails with
 * PostgreSQL's `unique_violation` on `approvals_request_open` when the
 * subject has an open request already.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The request of `@fundusstack/server-sdk/approvals`, its identified requester and author, the snapshot of its subject, its
 *   warnings and the findings in its definitions.
 * @returns The inserted row, or `internal` when no row was returned.
 */
export async function insertApproval(
  transaction: ITenantTransaction,
  input: {
    readonly request: IApprovalRequest;
    readonly requester: IIdentifiedActor;
    readonly author: IIdentifiedActor | undefined;
    readonly snapshot: IApprovalSnapshot;
    readonly warnings: readonly string[];
    readonly findings: readonly IDefinitionFinding[];
  },
): Promise<IResult<IApprovalRow, IRequestError>> {
  const { request } = input;
  return rowOf(
    await transaction.database
      .insert(approvalsRequest)
      .values({
        tenantId: transaction.tenantId,
        id: request.id,
        subjectType: request.subject.type,
        subjectId: request.subject.id,
        requesterType: input.requester.type,
        requesterId: input.requester.id,
        authorType: input.author?.type ?? null,
        authorId: input.author?.id ?? null,
        reason: request.reason,
        policy: request.policy,
        snapshot: input.snapshot,
        warnings: [...input.warnings],
        findings: [...input.findings],
        createdAt: new Date(request.createdAt),
        expiresAt: request.expiresAt === undefined ? null : new Date(request.expiresAt),
        ...approvalChangesOf(request),
      })
      .returning(),
    "The approval was not inserted.",
  );
}
