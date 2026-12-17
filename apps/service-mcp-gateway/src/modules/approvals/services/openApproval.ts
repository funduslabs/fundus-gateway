import { createApprovalRequest } from "@fundusstack/approvals";
import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { requestErrorOf } from "../../../shared/results/requestErrorOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import type { OpenApprovalInput } from "../interfaces/OpenApprovalInput.ts";
import { insertApproval } from "../repositories/insertApproval.ts";
import { createUuidV7 } from "../../../shared/ids/createUuidV7.ts";

/**
 * Opens a pending approval request for a subject in the caller's
 * transaction, with `@fundusstack/approvals` and the policy of the subject's
 * type. The subject's own state change emits the event; a subject with an
 * open request must withdraw it first (`withdrawOpenApproval`).
 */
export async function openApproval(
  transaction: TenantTransaction,
  input: OpenApprovalInput,
): Promise<IResult<ApprovalRow, RequestError>> {
  const created = createApprovalRequest({
    id: createUuidV7(),
    tenantId: transaction.tenantId,
    subject: { type: input.subjectType, id: input.subjectId },
    requester: { type: input.requester.type, id: input.requester.id },
    reason: input.reason,
    policy: input.policy,
    ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
  });
  if (!created.isOk) {
    return err(requestErrorOf(new Error(`The approval was not created: ${created.error.message}`)));
  }
  return ok(
    await insertApproval(transaction, {
      request: created.value.request,
      snapshot: input.snapshot,
      warnings: input.warnings,
    }),
  );
}
