import {
  type ApprovalChange,
  type ApprovalOutcome,
  approveApprovalRequest,
  rejectApprovalRequest,
} from "@fundusstack/approvals";
import { err, type IdentifiedActor, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { approvalFailureError } from "../approvalFailureError.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import { approvalRequestOf } from "../mappers/approvalRequestOf.ts";
import { updateApprovalRow } from "../repositories/updateApprovalRow.ts";

/**
 * Records one decision on a request the caller locked in its transaction
 * (`findApproval` with `lock`), with `@fundusstack/approvals`, and stores
 * the result. The caller has checked the approver's permission on the
 * subject and emits the subject's event for `change.kind`. A refusal is
 * its error (`approvalFailureError`).
 */
export async function decideApproval(
  transaction: TenantTransaction,
  input: {
    readonly row: ApprovalRow;
    readonly approver: IdentifiedActor;
    readonly outcome: ApprovalOutcome;
    readonly reason: string | undefined;
  },
): Promise<IResult<{ readonly row: ApprovalRow; readonly change: ApprovalChange }, RequestError>> {
  const decide = input.outcome === "approved" ? approveApprovalRequest : rejectApprovalRequest;
  const decided = decide({
    request: approvalRequestOf(input.row),
    approver: { type: input.approver.type, id: input.approver.id },
    tenantId: transaction.tenantId,
    ...(input.reason === undefined ? {} : { reason: input.reason }),
  });
  if (!decided.isOk) return err(approvalFailureError(decided.error));
  const rowWritten = await updateApprovalRow(transaction, decided.value.request);
  if (!rowWritten.isOk) return rowWritten;
  const row = rowWritten.value;
  return ok({ row, change: decided.value });
}
