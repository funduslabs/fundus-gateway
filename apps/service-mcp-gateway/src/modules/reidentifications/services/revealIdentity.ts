import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { lockPseudonymMapping } from "../../../repositories/lockPseudonymMapping.ts";
import { pseudonymSqlOf } from "../../../repositories/pseudonymSqlOf.ts";
import { approvalRequestOf } from "../../../services/approvalRequestOf.ts";
import { clientLabelOf } from "../../../services/clientLabelOf.ts";
import { findCitedAuditRecords } from "../../../repositories/findCitedAuditRecords.ts";
import type { IRevealOutcome } from "../interfaces/IRevealOutcome.ts";
import type { IReidentificationRow } from "../interfaces/IReidentificationRow.ts";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import { readReidentification } from "./readReidentification.ts";
import { updateReidentification } from "../repositories/updateReidentification.ts";
import { revealRefused } from "../errors/revealRefused.ts";
import { canReidentify } from "./canReidentify.ts";
import { closeReidentification } from "./closeReidentification.ts";
import { isBeforeRestore } from "./isBeforeRestore.ts";
import { revealRefusalOf } from "./revealRefusalOf.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/** The subject of the `404` of a missing re-identification. */
const NOT_FOUND = "The re-identification";

/**
 * Closes the re-identification, locked again, for the reason, and answers that reason.
 *
 * @param transaction - The tenant transaction.
 * @param input - The re-identification's ID and the reason it is closed for.
 * @returns The reason as the reveal's outcome, or the error of the read or the close.
 */
async function closedAs(
  transaction: ITenantTransaction,
  input: { readonly reidentificationId: string; readonly reason: "restored" | "subject_erased" },
): Promise<IResult<"erased" | "restored", IRequestError>> {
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
 * Resolves the pseudonym with `@fundusstack/server-sdk/pseudonymization`, which takes
 * the subject lock, checks the erasure journal before the mapping and
 * fences the approval against a second use.
 *
 * @param context - The request's context, with the pseudonymizer and the requester.
 * @param transaction - The tenant transaction.
 * @param view - The re-identification with its approval request.
 * @returns The user ID, `erased` once the request is closed for a deleted person, or the refusal.
 */
async function resolveIdentity(
  context: IRequestContext,
  transaction: ITenantTransaction,
  view: IReidentificationView,
): Promise<IResult<{ readonly userId: string } | "erased" | "restored", IRequestError>> {
  const reidentified = await context.pseudonymizer.reidentify({
    sql: pseudonymSqlOf(transaction),
    tenantId: transaction.tenantId,
    pseudonym: view.reidentification.pseudonym,
    approval: approvalRequestOf(view.approval),
    requester: { type: "user", id: context.caller.principal.id },
  });
  if (reidentified.isOk) return ok({ userId: reidentified.value.userId });
  const { code } = reidentified.error;
  if (code === "pseudonym_not_found") {
    return closedAs(transaction, { reidentificationId: view.reidentification.id, reason: "subject_erased" });
  }
  if (code === "approval_already_used") return err(revealRefused("already_revealed"));
  if (code === "reidentification_not_approved") return err(revealRefused("reveal_window_closed"));
  return err(requestErrorOfStack(reidentified.error));
}

/**
 * Under the subject lock: checks the permissions, then the state and the
 * deadline once more, so a reveal that waited past its window, behind a
 * sweep or a revocation discloses nothing; then marks the re-identification
 * `revealed` and queues `mcp-gateway.pseudonym.reidentified`. Every refusal
 * returns err(…), which rolls back the approval's use; the deadline is read
 * last, after the slow permission check, and its time is the one the reveal records.
 *
 * @param context - The request's context, with the requester.
 * @param transaction - The tenant transaction.
 * @param reidentificationId - The re-identification's ID.
 * @returns The revealed row, or the `404`, the refusal or another error.
 */
async function markRevealed(
  context: IRequestContext,
  transaction: ITenantTransaction,
  reidentificationId: string,
): Promise<IResult<IReidentificationRow, IRequestError>> {
  const requester = { type: "user", id: context.caller.principal.id } as const;
  const permittedNow = await canReidentify(context);
  if (!permittedNow.isOk) return permittedNow;
  if (!permittedNow.value) return err(notFoundError(NOT_FOUND));
  const lockedRead = await readReidentification(transaction, { reidentificationId, lock: "update" });
  if (!lockedRead.isOk) return lockedRead;
  const locked = lockedRead.value;
  if (locked === undefined) return err(notFoundError(NOT_FOUND));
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
  return ok(row);
}

/**
 * The client of each cited record: its label and the id and name behind it.
 *
 * @param transaction - The tenant transaction.
 * @param row - The revealed re-identification.
 * @returns One client per cited record, in the order cited.
 */
async function clientsOf(
  transaction: ITenantTransaction,
  row: IReidentificationRow,
): Promise<Exclude<IRevealOutcome, string>["clients"]> {
  const records = await findCitedAuditRecords(transaction, row.auditRecordIds);
  return row.auditRecordIds.map((auditRecordId) => {
    const record = records.find((candidate) => candidate.id === auditRecordId);
    return {
      auditRecordId,
      client: record === undefined ? null : clientLabelOf(record),
      clientId: record?.clientId ?? null,
      clientName: record?.clientName ?? null,
    };
  });
}

/**
 * The transaction of `revealReidentification`: reads the request, closes it
 * when it predates a restore or the person was deleted, resolves the
 * pseudonym under the subject lock and marks the request `revealed`.
 *
 * @param context - The request's context.
 * @param transaction - The tenant transaction.
 * @param reidentificationId - The ID of the re-identification to reveal.
 * @returns The identity, `erased` or `restored`, or the `403`, `404`, `409` or other error.
 */
export async function revealIdentity(
  context: IRequestContext,
  transaction: ITenantTransaction,
  reidentificationId: string,
): Promise<IResult<IRevealOutcome, IRequestError>> {
  const viewRead = await readReidentification(transaction, { reidentificationId });
  if (!viewRead.isOk) return viewRead;
  const view = viewRead.value;
  if (view === undefined) return err(notFoundError(NOT_FOUND));
  // Closed and committed, then answered with the refusal.
  if (isBeforeRestore(context.config, view.reidentification)) {
    return closedAs(transaction, { reidentificationId, reason: "restored" });
  }
  const refusal = revealRefusalOf(view, { requesterId: context.caller.principal.id, now: Date.now() });
  if (refusal !== undefined) return err(refusal);
  // The mapping row first, as a request and the erasure of a person take it, then the subject
  // lock: an erasure holding the row is waited for and then leaves no row.
  if (!(await lockPseudonymMapping(transaction, view.reidentification.pseudonym))) {
    return closedAs(transaction, { reidentificationId, reason: "subject_erased" });
  }
  const identity = await resolveIdentity(context, transaction, view);
  if (!identity.isOk) return identity;
  if (typeof identity.value === "string") return ok(identity.value);
  const row = await markRevealed(context, transaction, reidentificationId);
  if (!row.isOk) return row;
  const clients = await clientsOf(transaction, row.value);
  return ok({
    view: { ...view, reidentification: row.value, dueAt: null },
    userId: identity.value.userId,
    clients,
  });
}
