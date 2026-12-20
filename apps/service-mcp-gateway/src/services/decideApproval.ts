import {
  type IApprovalChange,
  type IApprovalOutcome,
  approveApprovalRequest,
  rejectApprovalRequest,
} from "@fundusstack/approvals";
import { err, type IIdentifiedActor, type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { approvalFailureError } from "../errors/approvalFailureError.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalRequestOf } from "./approvalRequestOf.ts";
import { updateApprovalRow } from "../repositories/updateApprovalRow.ts";

/**
 * Records one decision on a request the caller locked in its transaction
 * (`findApproval` with `lock`), with `@fundusstack/approvals`, and stores
 * the result. The caller has checked the approver's permission on the
 * subject and emits the subject's event for `change.kind`. A refusal is
 * its error (`approvalFailureError`).
 *
 * @param transaction - The tenant transaction that locked the request.
 * @param input - The locked request's row, the approver, the outcome and the approver's optional reason.
 * @returns The updated row and the change, or the refusal of `@fundusstack/approvals` or the failed write.
 */
export async function decideApproval(
  transaction: ITenantTransaction,
  input: {
    readonly row: IApprovalRow;
    readonly approver: IIdentifiedActor;
    readonly outcome: IApprovalOutcome;
    readonly reason: string | undefined;
  },
): Promise<IResult<{ readonly row: IApprovalRow; readonly change: IApprovalChange }, IRequestError>> {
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
