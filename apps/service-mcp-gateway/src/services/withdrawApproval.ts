import { withdrawApprovalRequest } from "@fundusstack/server-sdk/approvals";
import { err, type IIdentifiedActor, type IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalRequestOf } from "./approvalRequestOf.ts";
import { updateApprovalRow } from "../repositories/updateApprovalRow.ts";

/**
 * Withdraws a pending request the caller locked in its transaction
 * (`findApproval` with `lock`), with `@fundusstack/server-sdk/approvals`: what it asked
 * to approve can no longer be approved. The caller emits its subject's event.
 *
 * @param transaction - The tenant transaction that locked the request.
 * @param input - The locked request's row, the actor who withdraws it, the reason, and the time, now by default.
 * @returns The updated row, or an internal error when the request could not be withdrawn.
 */
export async function withdrawApproval(
  transaction: ITenantTransaction,
  input: {
    readonly row: IApprovalRow;
    readonly actor: IIdentifiedActor;
    readonly reason: string;
    readonly now?: Date;
  },
): Promise<IResult<IApprovalRow, IRequestError>> {
  const withdrawn = withdrawApprovalRequest({
    request: approvalRequestOf(input.row),
    actor: { type: input.actor.type, id: input.actor.id },
    tenantId: transaction.tenantId,
    reason: input.reason,
    ...(input.now === undefined ? {} : { now: input.now }),
  });
  if (!withdrawn.isOk) {
    return err(
      requestErrorOf(new Error(`The approval ${input.row.id} was not withdrawn: ${withdrawn.error.message}`)),
    );
  }
  return await updateApprovalRow(transaction, withdrawn.value.request);
}
