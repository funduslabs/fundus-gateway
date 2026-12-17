import { expireApprovalRequest } from "@fundusstack/approvals";
import { type Actor, err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { requestErrorOf } from "../../../shared/results/requestErrorOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import { approvalRequestOf } from "../mappers/approvalRequestOf.ts";
import { updateApprovalRow } from "../repositories/updateApprovalRow.ts";

/**
 * Closes a pending request past its `expiresAt` as `expired`, with
 * `@fundusstack/approvals`, in the caller's transaction, which locked it
 * (`findApproval` with `lock`). The caller emits its subject's event.
 */
export async function expireApproval(
  transaction: TenantTransaction,
  input: { readonly row: ApprovalRow; readonly actor: Actor; readonly now?: Date },
): Promise<IResult<ApprovalRow, RequestError>> {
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
  return ok(await updateApprovalRow(transaction, expired.value.request));
}
