import { createApprovalRequest } from "@fundusstack/server-sdk/approvals";
import { err, type IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import type { IOpenApprovalArgs } from "../interfaces/IOpenApprovalArgs.ts";
import { insertApproval } from "../repositories/insertApproval.ts";
import { approvalCheckOf } from "./approvalCheckOf.ts";
import { createUuidV7 } from "./createUuidV7.ts";

/**
 * Opens a pending approval request for a subject in the caller's
 * transaction, with `@fundusstack/server-sdk/approvals` and the policy of the subject's
 * type. The tool definitions of the snapshot are checked for hidden
 * instructions first (`approvalCheckOf`), so no request is opened, and none
 * approved, without the check. The subject's own state change emits the
 * event; a subject with an open request must withdraw it first
 * (`withdrawOpenApproval`).
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The subject, requester, optional author, reason, policy, optional expiry, snapshot and warnings of the request.
 * @returns The stored request, or an internal error when it could not be created or inserted.
 */
export async function openApproval(
  transaction: ITenantTransaction,
  input: IOpenApprovalArgs,
): Promise<IResult<IApprovalRow, IRequestError>> {
  const check = approvalCheckOf(input);
  const created = createApprovalRequest({
    id: createUuidV7(),
    tenantId: transaction.tenantId,
    subject: { type: input.subjectType, id: input.subjectId },
    requester: { type: input.requester.type, id: input.requester.id },
    reason: input.reason,
    policy: check.policy,
    ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
  });
  if (!created.isOk) {
    return err(requestErrorOf(new Error(`The approval was not created: ${created.error.message}`)));
  }
  return insertApproval(transaction, {
    request: created.value.request,
    requester: input.requester,
    author: input.author,
    snapshot: input.snapshot,
    warnings: check.warnings,
    findings: check.findings,
  });
}
