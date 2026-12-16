import { createApprovalRequest } from "@fundusstack/approvals";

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
): Promise<ApprovalRow> {
  const created = createApprovalRequest({
    id: createUuidV7(),
    tenantId: transaction.tenantId,
    subject: { type: input.subjectType, id: input.subjectId },
    requester: { type: input.requester.type, id: input.requester.id },
    reason: input.reason,
    policy: input.policy,
    ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt }),
  });
  if (!created.isOk) throw new Error(`The approval was not created: ${created.error.message}`);
  return insertApproval(transaction, {
    request: created.value.request,
    snapshot: input.snapshot,
    warnings: input.warnings,
  });
}
