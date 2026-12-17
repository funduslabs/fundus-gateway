import { withdrawApprovalRequest } from "@fundusstack/approvals";
import { err, type IdentifiedActor, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { requestErrorOf } from "../../../shared/results/requestErrorOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import { approvalRequestOf } from "../mappers/approvalRequestOf.ts";
import { findOpenApproval } from "../repositories/findOpenApproval.ts";
import { updateApprovalRow } from "../repositories/updateApprovalRow.ts";

/**
 * Withdraws the open request of a subject, if it has one, in the caller's
 * transaction: what it asked to approve no longer exists, because the
 * subject changed or was removed. Returns the withdrawn request.
 */
export async function withdrawOpenApproval(
  transaction: TenantTransaction,
  input: {
    readonly subjectType: string;
    readonly subjectId: string;
    readonly actor: IdentifiedActor;
    readonly reason: string;
  },
): Promise<IResult<ApprovalRow | undefined, RequestError>> {
  const open = await findOpenApproval(transaction, { type: input.subjectType, id: input.subjectId });
  if (open === undefined) return ok(undefined);
  const withdrawn = withdrawApprovalRequest({
    request: approvalRequestOf(open),
    actor: { type: input.actor.type, id: input.actor.id },
    tenantId: transaction.tenantId,
    reason: input.reason,
  });
  if (!withdrawn.isOk) {
    return err(
      requestErrorOf(new Error(`The approval ${open.id} was not withdrawn: ${withdrawn.error.message}`)),
    );
  }
  return ok(await updateApprovalRow(transaction, withdrawn.value.request));
}
