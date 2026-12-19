import type { ApprovalOutcome } from "@fundusstack/approvals";
import { err, type IResult, ok } from "@fundusstack/core";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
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
    readonly outcome: ApprovalOutcome;
    readonly reason: string;
  },
): Promise<IResult<OperationResult, RequestError>> {
  const { reidentificationId } = input;
  const permitted = await requireReidentificationAccess(context);
  if (!permitted.isOk) return permitted;
  const approver = { type: "user", id: context.caller.principal.id } as const;
  const revealWindowMs = context.config.audit.reidentification.revealWindowHours * 3_600_000;
  const notFound = notFoundError("The re-identification");
  const decided = await withTenantTransaction(
    context,
    async (transaction): Promise<IResult<IReidentificationView | "erased" | "restored", RequestError>> => {
      const foundRead = await readReidentification(transaction, { reidentificationId });
      if (!foundRead.isOk) return foundRead;
      const found = foundRead.value;
      if (found === undefined) return err(notFound);
      const mapped = await lockPseudonymMapping(transaction, found.reidentification.pseudonym);
      const viewRead = await readReidentification(transaction, { reidentificationId, lock: "update" });
      if (!viewRead.isOk) return viewRead;
      const view = viewRead.value;
      if (view === undefined) return err(notFound);
      // Once the locks are held: a permission revoked while this decision waited counts.
      const permittedNow = await canReidentify(context);
      if (!permittedNow.isOk) return permittedNow;
      if (!permittedNow.value) return err(notFound);
      if (view.reidentification.status === "requested") {
        // Closed and committed, then answered with the refusal.
        if (!mapped) {
          const closed = await closeReidentification(transaction, { view, reason: "subject_erased" });
          return closed.isOk ? ok("erased" as const) : closed;
        }
        if (isBeforeRestore(context.config, view.reidentification)) {
          const closed = await closeReidentification(transaction, { view, reason: "restored" });
          return closed.isOk ? ok("restored" as const) : closed;
        }
      }
      const decision = await decideApproval(transaction, {
        row: view.approval,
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
    },
  );
  if (!decided.isOk) return decided;
  if (decided.value === "erased") return err(subjectErased());
  if (decided.value === "restored") return err(reidentificationRestored());
  return ok(createResourceResult({ status: 200, resource: reidentificationResourceOf(decided.value) }));
}
