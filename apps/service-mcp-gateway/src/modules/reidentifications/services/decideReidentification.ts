import type { IApprovalOutcome } from "@fundusstack/server-sdk/approvals";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { lockPseudonymMapping } from "../../../repositories/lockPseudonymMapping.ts";
import { decideApproval } from "../../../services/decideApproval.ts";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import { reidentificationResourceOf } from "./reidentificationResourceOf.ts";
import { readReidentification } from "./readReidentification.ts";
import { updateReidentification } from "../repositories/updateReidentification.ts";
import { reidentificationRestored } from "../errors/reidentificationRestored.ts";
import { subjectErased } from "../errors/subjectErased.ts";
import { canReidentify } from "./canReidentify.ts";
import { requireReidentificationAccess } from "./requireReidentificationAccess.ts";
import { closeReidentification } from "./closeReidentification.ts";
import { emitReidentificationEvent } from "./emitReidentificationEvent.ts";
import { isBeforeRestore } from "./isBeforeRestore.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";

/** The subject of the `404` of a missing re-identification. */
const NOT_FOUND = "The re-identification";

/**
 * Reads the re-identification, locks its pseudonym's mapping row, then the
 * request, and checks the caller's permissions again once the locks are
 * held: a permission revoked while this decision waited counts.
 *
 * @param context - The request's context.
 * @param transaction - The tenant transaction.
 * @param reidentificationId - The re-identification's ID.
 * @returns The locked view and whether the pseudonym is still mapped, or `404` or another error.
 */
async function lockForDecision(
  context: IRequestContext,
  transaction: ITenantTransaction,
  reidentificationId: string,
): Promise<IResult<{ readonly view: IReidentificationView; readonly isMapped: boolean }, IRequestError>> {
  const foundRead = await readReidentification(transaction, { reidentificationId });
  if (!foundRead.isOk) return foundRead;
  const found = foundRead.value;
  if (found === undefined) return err(notFoundError(NOT_FOUND));
  const isMapped = await lockPseudonymMapping(transaction, found.reidentification.pseudonym);
  const viewRead = await readReidentification(transaction, { reidentificationId, lock: "update" });
  if (!viewRead.isOk) return viewRead;
  const view = viewRead.value;
  if (view === undefined) return err(notFoundError(NOT_FOUND));
  const permittedNow = await canReidentify(context);
  if (!permittedNow.isOk) return permittedNow;
  if (!permittedNow.value) return err(notFoundError(NOT_FOUND));
  return ok({ view, isMapped });
}

/**
 * Closes a waiting request that can no longer be decided: `subject_erased`
 * when the person was deleted meanwhile, `restored` when it was requested
 * before a recorded database restore. Closed and committed, then answered
 * with the refusal.
 *
 * @param context - The request's context, with the recorded restore time.
 * @param transaction - The tenant transaction.
 * @param locked - The locked view and whether the pseudonym is still mapped.
 * @returns Why it was closed, `undefined` when it can be decided, or the error of the close.
 */
async function closeUndecidable(
  context: IRequestContext,
  transaction: ITenantTransaction,
  locked: { readonly view: IReidentificationView; readonly isMapped: boolean },
): Promise<IResult<"erased" | "restored" | undefined, IRequestError>> {
  const { view } = locked;
  if (view.reidentification.status !== "requested") return ok(undefined);
  if (!locked.isMapped) {
    const closed = await closeReidentification(transaction, { view, reason: "subject_erased" });
    return closed.isOk ? ok("erased" as const) : closed;
  }
  if (isBeforeRestore(context.config, view.reidentification)) {
    const closed = await closeReidentification(transaction, { view, reason: "restored" });
    return closed.isOk ? ok("restored" as const) : closed;
  }
  return ok(undefined);
}

/**
 * Decides the approval request, moves the re-identification to `approved`
 * (starting the reveal window) or `rejected`, and emits its event.
 *
 * @param context - The request's context, with the approver and the reveal window.
 * @param transaction - The tenant transaction.
 * @param input - The locked view, the outcome and the decider's comment.
 * @returns The decided view, or the error of the decision, the update or the event.
 */
async function applyDecision(
  context: IRequestContext,
  transaction: ITenantTransaction,
  input: {
    readonly view: IReidentificationView;
    readonly outcome: IApprovalOutcome;
    readonly reason: string;
  },
): Promise<IResult<IReidentificationView, IRequestError>> {
  const approver = { type: "user", id: context.caller.principal.id } as const;
  const revealWindowMs = context.config.audit.reidentification.revealWindowHours * 3_600_000;
  const reidentificationId = input.view.reidentification.id;
  const decision = await decideApproval(transaction, {
    row: input.view.approval,
    approver,
    outcome: input.outcome,
    reason: input.reason,
  });
  if (!decision.isOk) return decision;
  const { row: approval, change } = decision.value;
  const now = new Date(change.occurredAt);
  const isApproved = change.kind === "approved";
  const dueAt = isApproved ? new Date(now.getTime() + revealWindowMs) : null;
  const row = await updateReidentification(transaction, {
    reidentificationId,
    from: ["requested"],
    changes: isApproved ? { status: "approved", approvedAt: now } : { status: "rejected", closedAt: now },
    dueAt,
  });
  if (row === undefined) {
    return err(requestErrorOf(new Error(`The re-identification ${reidentificationId} was not waiting.`)));
  }
  const announced = await emitReidentificationEvent(transaction, {
    change: isApproved ? "approved" : "rejected",
    row,
    actor: approver,
  });
  if (!announced.isOk) return announced;
  return ok({ reidentification: row, approval, dueAt });
}

/**
 * `approveReidentification` and `rejectReidentification`:
 * a second person with both permissions decides with a comment. Before the
 * request is looked up, anyone without both permissions (only people hold
 * `reidentify_audit`) is refused with `403` `permission_missing`; a request that is missing or of another tenant is
 * `404`; the requester `409` `approver_is_requester` (four eyes,
 * compared by user id), a request no longer waiting `409`
 * `approval_closed` or `approval_expired`. The pseudonym's mapping row is
 * locked first; when the person was deleted meanwhile, the
 * request is closed as `subject_erased` and the answer is `409`
 * `subject_erased`; one requested before a recorded database restore is
 * closed as `restored` (`409` `reidentification_restored`). An approval starts the reveal window and emits
 * `mcp-gateway.reidentification.approved`; a rejection is final and emits
 * `mcp-gateway.reidentification.rejected`.
 *
 * @param context - The request's context.
 * @param input - The re-identification's ID, the outcome (approve or reject) and the decider's comment.
 * @returns The `200` answer with the decided re-identification's resource, or the `403`, `404`, `409` or other error.
 */
export async function decideReidentification(
  context: IRequestContext,
  input: {
    readonly reidentificationId: string;
    readonly outcome: IApprovalOutcome;
    readonly reason: string;
  },
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireReidentificationAccess(context);
  if (!permitted.isOk) return permitted;
  const decided = await withTenantTransaction(
    context,
    async (transaction): Promise<IResult<IReidentificationView | "erased" | "restored", IRequestError>> => {
      const locked = await lockForDecision(context, transaction, input.reidentificationId);
      if (!locked.isOk) return locked;
      const undecidable = await closeUndecidable(context, transaction, locked.value);
      if (!undecidable.isOk) return undecidable;
      if (undecidable.value !== undefined) return ok(undecidable.value);
      return applyDecision(context, transaction, { ...input, view: locked.value.view });
    },
  );
  if (!decided.isOk) return decided;
  if (decided.value === "erased") return err(subjectErased());
  if (decided.value === "restored") return err(reidentificationRestored());
  return ok(createResourceResult({ status: 200, resource: reidentificationResourceOf(decided.value) }));
}
