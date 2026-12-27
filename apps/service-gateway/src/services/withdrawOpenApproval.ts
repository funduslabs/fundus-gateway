import { withdrawApprovalRequest } from "@fundusstack/server-sdk/approvals";
import { err, type IIdentifiedActor, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalRequestOf } from "./approvalRequestOf.ts";
import { findOpenApproval } from "../repositories/findOpenApproval.ts";
import { updateApprovalRow } from "../repositories/updateApprovalRow.ts";

/**
 * Withdraws the open request of a subject, if it has one, in the caller's
 * transaction: what it asked to approve no longer exists, because the
 * subject changed or was removed. Returns the withdrawn request.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The subject's type and ID, the actor who withdraws, and the reason.
 * @returns The withdrawn request's row, `undefined` without an open request, or an internal error.
 */
export async function withdrawOpenApproval(
  transaction: ITenantTransaction,
  input: {
    readonly subjectType: string;
    readonly subjectId: string;
    readonly actor: IIdentifiedActor;
    readonly reason: string;
  },
): Promise<IResult<IApprovalRow | undefined, IRequestError>> {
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
  return await updateApprovalRow(transaction, withdrawn.value.request);
}
