import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { gatewayActor } from "../../../constants/gatewayActor.ts";
import { gatewayApprovalActor } from "../../../constants/gatewayApprovalActor.ts";
import { expireApproval } from "../../approvals/services/expireApproval.ts";
import { withdrawApproval } from "../../approvals/services/withdrawApproval.ts";
import type { ReidentificationRow } from "../interfaces/ReidentificationRow.ts";
import type { ReidentificationView } from "../interfaces/ReidentificationView.ts";
import { openReidentificationStatuses } from "../constants/openReidentificationStatuses.ts";
import { type reidentificationCloseReasons } from "../constants/reidentificationCloseReasons.ts";
import { updateReidentification } from "../repositories/updateReidentification.ts";
import { emitReidentificationEvent } from "./emitReidentificationEvent.ts";

/**
 * Closes an open re-identification the caller locked, as the gateway, with
 * `mcp-gateway.reidentification.closed`. A request
 * still waiting for its decision closes its approval request too: expired
 * once past its expiry (also when the person was erased meanwhile),
 * withdrawn otherwise; an approved one stays
 * approved, and `@fundusstack/pseudonymization` refuses it after the window
 * anyway. Returns `undefined` when it was not open any more.
 */
export async function closeReidentification(
  transaction: TenantTransaction,
  input: {
    readonly view: ReidentificationView;
    readonly reason: (typeof reidentificationCloseReasons)[number];
  },
): Promise<IResult<ReidentificationRow | undefined, RequestError>> {
  const { reidentification, approval } = input.view;
  if (approval.status === "pending") {
    // Past its expiry the approvals package only lets the request expire, whatever the
    // re-identification's own close reason is.
    // One time for the check and the transition, so the expiry cannot pass between them.
    const now = new Date();
    const expired = approval.expiresAt !== null && approval.expiresAt.getTime() <= now.getTime();
    const closed = expired
      ? await expireApproval(transaction, { row: approval, actor: gatewayApprovalActor, now })
      : await withdrawApproval(transaction, {
          row: approval,
          actor: gatewayApprovalActor,
          reason: `The re-identification was closed (${input.reason}).`,
          now,
        });
    if (!closed.isOk) return closed;
  }
  const row = await updateReidentification(transaction, {
    reidentificationId: reidentification.id,
    from: openReidentificationStatuses,
    changes: { status: "closed", closeReason: input.reason, closedAt: new Date() },
    dueAt: null,
  });
  if (row !== undefined) {
    const announced = await emitReidentificationEvent(transaction, {
      change: "closed",
      row,
      actor: gatewayActor,
    });
    if (!announced.isOk) return announced;
  }
  return ok(row);
}
