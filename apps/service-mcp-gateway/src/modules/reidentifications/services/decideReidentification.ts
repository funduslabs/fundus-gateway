import type { ApprovalOutcome } from "@fundusstack/approvals";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { lockPseudonymMapping } from "../../../shared/pseudonyms/lockPseudonymMapping.ts";
import { decideApproval } from "../../approvals/index.ts";
import { reidentificationResourceOf } from "../mappers/reidentificationResourceOf.ts";
import { readReidentification } from "./readReidentification.ts";
import { updateReidentification } from "../repositories/updateReidentification.ts";
import { reidentificationRestored } from "../reidentificationRestored.ts";
import { subjectErased } from "../subjectErased.ts";
import { canReidentify, requireReidentificationAccess } from "./canReidentify.ts";
import { closeReidentification } from "./closeReidentification.ts";
import { emitReidentificationEvent } from "./emitReidentificationEvent.ts";
import { isBeforeRestore } from "./isBeforeRestore.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `approveReidentification` and `rejectReidentification`:
 * a second person with both permissions decides with a comment. Before the
 * request is looked up, a service account is refused with `403`
 * `person_required` and anyone without both permissions with `403`
 * `permission_missing`; a request that is missing or of another tenant is
 * `404`; the requester `409` `approver_is_requester` (four eyes,
 * compared by user id), a request no longer waiting `409`
 * `approval_closed` or `approval_expired`. The pseudonym's mapping row is
 * locked first; when the person was deleted meanwhile, the
 * request is closed as `subject_erased` and the answer is `409`
 * `subject_erased`; one requested before a recorded database restore is
 * closed as `restored` (`409` `reidentification_restored`). An approval starts the reveal window and emits
 * `mcp-gateway.reidentification.approved`; a rejection is final and emits
 * `mcp-gateway.reidentification.rejected`.
 */
export async function decideReidentification(
  context: RequestContext,
  input: {
    readonly reidentificationId: string;
    readonly outcome: ApprovalOutcome;
    readonly reason: string;
  },
): Promise<OperationResult> {
  const { reidentificationId } = input;
  await requireReidentificationAccess(context);
  const approver = { type: "user", id: context.caller.principal.id } as const;
  const revealWindowMs = context.config.audit.reidentification.revealWindowHours * 3_600_000;
  const decided = await withTenantTransactionThrowing(context, async (transaction) => {
    const found = await readReidentification(transaction, { reidentificationId });
    if (found === undefined) return undefined;
    const mapped = await lockPseudonymMapping(transaction, found.reidentification.pseudonym);
    const view = await readReidentification(transaction, { reidentificationId, lock: "update" });
    if (view === undefined) return undefined;
    // Once the locks are held: a permission revoked while this decision waited counts.
    if (!(await canReidentify(context))) return undefined;
    if (view.reidentification.status === "requested") {
      if (!mapped) {
        await closeReidentification(transaction, { view, reason: "subject_erased" });
        return "erased" as const;
      }
      if (isBeforeRestore(context.config, view.reidentification)) {
        await closeReidentification(transaction, { view, reason: "restored" });
        return "restored" as const;
      }
    }
    const { row: approval, change } = await decideApproval(transaction, {
      row: view.approval,
      approver,
      outcome: input.outcome,
      reason: input.reason,
    });
    const now = new Date(change.occurredAt);
    const approved = change.kind === "approved";
    const dueAt = approved ? new Date(now.getTime() + revealWindowMs) : null;
    const row = await updateReidentification(transaction, {
      reidentificationId,
      from: ["requested"],
      changes: approved ? { status: "approved", approvedAt: now } : { status: "rejected", closedAt: now },
      dueAt,
    });
    if (row === undefined) throw new Error(`The re-identification ${reidentificationId} was not waiting.`);
    await emitReidentificationEvent(transaction, {
      change: approved ? "approved" : "rejected",
      row,
      actor: approver,
    });
    return { reidentification: row, approval, dueAt };
  });
  if (decided === undefined) throw fundusErrorOf(notFoundError("The re-identification"));
  if (decided === "erased") throw subjectErased();
  if (decided === "restored") throw reidentificationRestored();
  return createResourceResult({ status: 200, resource: reidentificationResourceOf(decided) });
}
