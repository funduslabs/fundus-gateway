import { expireApprovalRequest } from "@fundusstack/server-sdk/approvals";
import { type IActor, err, type IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IApprovalRow } from "../interfaces/IApprovalRow.ts";
import { approvalRequestOf } from "./approvalRequestOf.ts";
import { updateApprovalRow } from "../repositories/updateApprovalRow.ts";

/**
 * Closes a pending request past its `expiresAt` as `expired`, with
 * `@fundusstack/server-sdk/approvals`, in the caller's transaction, which locked it
 * (`findApproval` with `lock`). The caller emits its subject's event.
 *
 * @param transaction - The tenant transaction that locked the request.
 * @param input - The locked request's row, the actor that expires it, and the time to compare with, now by default.
 * @returns The updated row, or an internal error when the request could not be expired.
 */
export async function expireApproval(
  transaction: ITenantTransaction,
  input: { readonly row: IApprovalRow; readonly actor: IActor; readonly now?: Date },
): Promise<IResult<IApprovalRow, IRequestError>> {
  const expired = expireApprovalRequest({
    request: approvalRequestOf(input.row),
    tenantId: transaction.tenantId,
    actor: input.actor,
    ...(input.now === undefined ? {} : { now: input.now }),
  });
  if (!expired.isOk) {
    return err(
      requestErrorOf(new Error(`The approval ${input.row.id} was not expired: ${expired.error.message}`)),
    );
  }
  return await updateApprovalRow(transaction, expired.value.request);
}
