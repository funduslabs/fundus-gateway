import { expireApprovalRequest } from "@funduslabs/approvals";
import type { Actor } from "@funduslabs/core";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import { approvalRequestOf } from "../mappers/approvalRequestOf.ts";
import { updateApprovalRow } from "../repositories/updateApprovalRow.ts";

/**
 * Closes a pending request past its `expiresAt` as `expired`, with
 * `@funduslabs/approvals`, in the caller's transaction, which locked it
 * (`findApproval` with `lock`). The caller emits its subject's event.
 */
export async function expireApproval(
  transaction: TenantTransaction,
  input: { readonly row: ApprovalRow; readonly actor: Actor; readonly now?: Date },
): Promise<ApprovalRow> {
  const expired = expireApprovalRequest({
    request: approvalRequestOf(input.row),
    tenantId: transaction.tenantId,
    actor: { type: input.actor.type, id: input.actor.id },
    ...(input.now === undefined ? {} : { now: input.now }),
  });
  if (!expired.ok) throw new Error(`The approval ${input.row.id} was not expired: ${expired.error.message}`);
  return updateApprovalRow(transaction, expired.value.request);
}
