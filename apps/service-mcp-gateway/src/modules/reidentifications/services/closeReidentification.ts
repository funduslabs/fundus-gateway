import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import { GATEWAY_APPROVAL_ACTOR } from "../../../constants/GATEWAY_APPROVAL_ACTOR.ts";
import { expireApproval } from "../../../services/expireApproval.ts";
import { withdrawApproval } from "../../../services/withdrawApproval.ts";
import type { IReidentificationRow } from "../interfaces/IReidentificationRow.ts";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import { OPEN_REIDENTIFICATION_STATUSES } from "../constants/OPEN_REIDENTIFICATION_STATUSES.ts";
import { type REIDENTIFICATION_CLOSE_REASONS } from "../constants/REIDENTIFICATION_CLOSE_REASONS.ts";
import { updateReidentification } from "../repositories/updateReidentification.ts";
import { emitReidentificationEvent } from "./emitReidentificationEvent.ts";

/**
 * Closes an open re-identification the caller locked, as the gateway, with
 * `mcp-gateway.reidentification.closed`. A request
 * still waiting for its decision closes its approval request too: expired
 * once past its expiry (also when the person was erased meanwhile),
 * withdrawn otherwise; an approved one stays
 * approved, and `@fundusstack/server-sdk/pseudonymization` refuses it after the window
 * anyway. Returns `undefined` when it was not open any more.
 *
 * @param transaction - The tenant transaction that holds the re-identification's lock.
 * @param input - The re-identification with its approval, and the reason it is closed for.
 * @returns The closed row, undefined if it was not open any more, or the error of the approval or event.
 */
export async function closeReidentification(
  transaction: ITenantTransaction,
  input: {
    readonly view: IReidentificationView;
    readonly reason: (typeof REIDENTIFICATION_CLOSE_REASONS)[number];
  },
): Promise<IResult<IReidentificationRow | undefined, IRequestError>> {
  const { reidentification, approval } = input.view;
  if (approval.status === "pending") {
    // Past its expiry the approvals package only lets the request expire, whatever the
    // re-identification's own close reason is.
    // One time for the check and the transition, so the expiry cannot pass between them.
    const now = new Date();
    const expired = approval.expiresAt !== null && approval.expiresAt.getTime() <= now.getTime();
    const closed = expired
      ? await expireApproval(transaction, { row: approval, actor: GATEWAY_APPROVAL_ACTOR, now })
      : await withdrawApproval(transaction, {
          row: approval,
          actor: GATEWAY_APPROVAL_ACTOR,
          reason: `The re-identification was closed (${input.reason}).`,
          now,
        });
    if (!closed.isOk) return closed;
  }
  const row = await updateReidentification(transaction, {
    reidentificationId: reidentification.id,
    from: OPEN_REIDENTIFICATION_STATUSES,
    changes: { status: "closed", closeReason: input.reason, closedAt: new Date() },
    dueAt: null,
  });
  if (row !== undefined) {
    const announced = await emitReidentificationEvent(transaction, {
      change: "closed",
      row,
      actor: GATEWAY_ACTOR,
    });
    if (!announced.isOk) return announced;
  }
  return ok(row);
}
