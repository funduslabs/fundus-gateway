import { withdrawApprovalRequest } from "@fundusstack/approvals";
import type { IdentifiedActor } from "@fundusstack/core";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApprovalRow } from "../interfaces/ApprovalRow.ts";
import { approvalRequestOf } from "../mappers/approvalRequestOf.ts";
import { updateApprovalRow } from "../repositories/updateApprovalRow.ts";

/**
 * Withdraws a pending request the caller locked in its transaction
 * (`findApproval` with `lock`), with `@fundusstack/approvals`: what it asked
 * to approve can no longer be approved. The caller emits its subject's event.
 */
export async function withdrawApproval(
  transaction: TenantTransaction,
  input: {
    readonly row: ApprovalRow;
    readonly actor: IdentifiedActor;
    readonly reason: string;
    readonly now?: Date;
  },
): Promise<ApprovalRow> {
  const withdrawn = withdrawApprovalRequest({
    request: approvalRequestOf(input.row),
    actor: { type: input.actor.type, id: input.actor.id },
    tenantId: transaction.tenantId,
    reason: input.reason,
    ...(input.now === undefined ? {} : { now: input.now }),
  });
  if (!withdrawn.isOk)
    throw new Error(`The approval ${input.row.id} was not withdrawn: ${withdrawn.error.message}`);
  return updateApprovalRow(transaction, withdrawn.value.request);
}
