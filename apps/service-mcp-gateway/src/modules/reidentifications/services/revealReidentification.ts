import { err, type IResult, ok } from "@fundusstack/core";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../errors/notFoundError.ts";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { lockPseudonymMapping } from "../../../repositories/lockPseudonymMapping.ts";
import { pseudonymSqlOf } from "../../../repositories/pseudonymSqlOf.ts";
import { approvalRequestOf } from "../../approvals/services/approvalRequestOf.ts";
import { clientLabelOf } from "../../audit/services/clientLabelOf.ts";
import { findCitedAuditRecords } from "../../audit/repositories/findCitedAuditRecords.ts";
import type { ReidentificationView } from "../interfaces/ReidentificationView.ts";
import { reidentificationResourceOf } from "./reidentificationResourceOf.ts";
import { readReidentification } from "./readReidentification.ts";
import { updateReidentification } from "../repositories/updateReidentification.ts";
import { revealRefused } from "../errors/revealRefused.ts";
import { reidentificationRestored } from "../errors/reidentificationRestored.ts";
import { subjectErased } from "../errors/subjectErased.ts";
import { canReidentify } from "./canReidentify.ts";
import { requireReidentificationAccess } from "./requireReidentificationAccess.ts";
import { closeReidentification } from "./closeReidentification.ts";
import { displayNameOf } from "./displayNameOf.ts";
import { isBeforeRestore } from "./isBeforeRestore.ts";
import { revealRefusalOf } from "./revealRefusalOf.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/** What the reveal's transaction found: the identity, or that the person was deleted. */
type Revealed =
  | {
      readonly view: ReidentificationView;
      readonly userId: string;
      readonly clients: readonly {
        readonly auditRecordId: string;
        readonly client: string | null;
        readonly clientId: string | null;
        readonly clientName: string | null;
      }[];
    }
  | "erased"
  | "restored";

/** Closes the re-identification, locked again, for the reason, and answers that reason. */
async function closedAs(
  transaction: TenantTransaction,
  input: { readonly reidentificationId: string; readonly reason: "restored" | "subject_erased" },
): Promise<IResult<"erased" | "restored", RequestError>> {
  const { reidentificationId, reason } = input;
  const closingRead = await readReidentification(transaction, { reidentificationId, lock: "update" });
  if (!closingRead.isOk) return closingRead;
  const closing = closingRead.value;
  if (closing !== undefined) {
    const closed = await closeReidentification(transaction, { view: closing, reason });
    if (!closed.isOk) return closed;
  }
  return ok(reason === "restored" ? "restored" : "erased");
}

/**
 * `revealReidentification`: the requester of an
 * approved re-identification sees, once and within the reveal window, the
 * user id behind the pseudonym, the display name the platform shows them,
 * and the client of each cited record: its label and the id and name behind it. In one transaction:
 * `@fundusstack/pseudonymization` resolves the pseudonym under its subject
 * lock and fences the approval against a second use, the
 * re-identification becomes `revealed` only if it is still `approved`, and
 * `mcp-gateway.pseudonym.reidentified` (the approval id only) is queued.
 * The identity is answered after the commit, never cached, and stored,
 * logged or sent nowhere else. Requester, state, deadline and permissions
 * are checked again once the subject lock is held. Before the request is
 * looked up, anyone without both permissions (only people hold
 * `reidentify_audit`) is refused with `403` `permission_missing`; a request
 * that is missing or of another tenant is `404`, anyone but the requester
 * gets `403` `not_requester`;
 * a deleted person closes the request as `subject_erased` (`409`), one
 * requested before a database restore as `restored` (`409`
 * `reidentification_restored`).
 */
export async function revealReidentification(
  context: RequestContext,
  reidentificationId: string,
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireReidentificationAccess(context);
  if (!permitted.isOk) return permitted;
  const requester = { type: "user", id: context.caller.principal.id } as const;
  const notFound = notFoundError("The re-identification");
  const revealed = await withTenantTransaction(
    context,
    async (transaction): Promise<IResult<Revealed, RequestError>> => {
      const viewRead = await readReidentification(transaction, { reidentificationId });
      if (!viewRead.isOk) return viewRead;
      const view = viewRead.value;
      if (view === undefined) return err(notFound);
      // Closed and committed, then answered with the refusal.
      if (isBeforeRestore(context.config, view.reidentification)) {
        return closedAs(transaction, { reidentificationId, reason: "restored" });
      }
      const refusal = revealRefusalOf(view, { requesterId: requester.id, now: Date.now() });
      if (refusal !== undefined) return err(refusal);
      // The mapping row first, as a request and the erasure of a person take it, then the subject
      // lock: an erasure holding the row is waited for and then leaves no row.
      if (!(await lockPseudonymMapping(transaction, view.reidentification.pseudonym))) {
        return closedAs(transaction, { reidentificationId, reason: "subject_erased" });
      }
      // Takes the subject lock and checks the erasure journal before the mapping.
      const reidentified = await context.pseudonymizer.reidentify({
        sql: pseudonymSqlOf(transaction),
        tenantId: transaction.tenantId,
        pseudonym: view.reidentification.pseudonym,
        approval: approvalRequestOf(view.approval),
        requester,
      });
      if (!reidentified.isOk) {
        const { code } = reidentified.error;
        if (code === "pseudonym_not_found") {
          return closedAs(transaction, { reidentificationId, reason: "subject_erased" });
        }
        if (code === "approval_already_used") return err(revealRefused("already_revealed"));
        if (code === "reidentification_not_approved") return err(revealRefused("reveal_window_closed"));
        return err(requestErrorOfStack(reidentified.error));
      }
      const { userId } = reidentified.value;
      // Under the subject lock: the permissions, then the state and the deadline once more, so
      // a reveal that waited past its window, behind a sweep or a revocation discloses nothing.
      // Every refusal returns err(…), which rolls back the approval's use; the deadline is read
      // last, after the slow permission check, and its time is the one the reveal records.
      const permittedNow = await canReidentify(context);
      if (!permittedNow.isOk) return permittedNow;
      if (!permittedNow.value) return err(notFound);
      const lockedRead = await readReidentification(transaction, { reidentificationId, lock: "update" });
      if (!lockedRead.isOk) return lockedRead;
      const locked = lockedRead.value;
      if (locked === undefined) return err(notFound);
      const now = new Date();
      const lateRefusal = revealRefusalOf(locked, { requesterId: requester.id, now: now.getTime() });
      if (lateRefusal !== undefined) return err(lateRefusal);
      const row = await updateReidentification(transaction, {
        reidentificationId,
        from: ["approved"],
        changes: { status: "revealed", revealedAt: now, closedAt: now },
        dueAt: null,
      });
      if (row === undefined) return err(revealRefused("already_revealed"));
      const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
        type: "mcp-gateway.pseudonym.reidentified",
        actor: requester,
        data: { approvalId: row.approvalId },
      });
      if (!emitted.isOk) return emitted;
      const records = await findCitedAuditRecords(transaction, row.auditRecordIds);
      const clients = row.auditRecordIds.map((auditRecordId) => {
        const record = records.find((candidate) => candidate.id === auditRecordId);
        return {
          auditRecordId,
          client: clientLabelOf(record?.clientNumber ?? null),
          clientId: record?.clientId ?? null,
          clientName: record?.clientName ?? null,
        };
      });
      return ok({ view: { ...view, reidentification: row, dueAt: null }, userId, clients });
    },
  );
  if (!revealed.isOk) return revealed;
  if (revealed.value === "erased") return err(subjectErased());
  if (revealed.value === "restored") return err(reidentificationRestored());
  const { view, userId, clients } = revealed.value;
  const displayName = await displayNameOf(context, userId);
  return ok({
    ...createResourceResult({
      status: 200,
      resource: reidentificationResourceOf(view),
      meta: { identity: { userId, displayName, clients } },
    }),
    headers: { "Cache-Control": "no-store" },
  });
}
