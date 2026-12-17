import { FundusError } from "@fundusstack/core";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { lockPseudonymMapping } from "../../../shared/pseudonyms/lockPseudonymMapping.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";
import { approvalRequestOf } from "../../approvals/index.ts";
import { clientLabelOf, findCitedAuditRecords } from "../../audit/index.ts";
import type { ReidentificationView } from "../interfaces/ReidentificationView.ts";
import { reidentificationResourceOf } from "../mappers/reidentificationResourceOf.ts";
import { readReidentification } from "./readReidentification.ts";
import { updateReidentification } from "../repositories/updateReidentification.ts";
import { revealRefused } from "../revealRefused.ts";
import { reidentificationRestored } from "../reidentificationRestored.ts";
import { subjectErased } from "../subjectErased.ts";
import { canReidentify, requireReidentificationAccess } from "./canReidentify.ts";
import { closeReidentification } from "./closeReidentification.ts";
import { displayNameOf } from "./displayNameOf.ts";
import { isBeforeRestore } from "./isBeforeRestore.ts";
import { revealRefusalOf } from "./revealRefusalOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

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
 * looked up, a service account is refused with `403` `person_required` and
 * anyone without both permissions with `403` `permission_missing`; a request
 * that is missing or of another tenant is `404`, anyone but the requester
 * gets `403` `not_requester`;
 * a deleted person closes the request as `subject_erased` (`409`), one
 * requested before a database restore as `restored` (`409`
 * `reidentification_restored`).
 */
export async function revealReidentification(
  context: RequestContext,
  reidentificationId: string,
): Promise<OperationResult> {
  await requireReidentificationAccess(context);
  const requester = { type: "user", id: context.caller.principal.id } as const;
  const revealed = await withTenantTransactionThrowing(
    context,
    async (transaction): Promise<Revealed | undefined> => {
      const view = await readReidentification(transaction, { reidentificationId });
      if (view === undefined) return undefined;
      if (isBeforeRestore(context.config, view.reidentification)) {
        const closing = await readReidentification(transaction, { reidentificationId, lock: "update" });
        if (closing !== undefined)
          await closeReidentification(transaction, { view: closing, reason: "restored" });
        return "restored";
      }
      const refusal = revealRefusalOf(view, { requesterId: requester.id, now: Date.now() });
      if (refusal !== undefined) throw refusal;
      // The mapping row first, as a request and the erasure of a person take it, then the subject
      // lock: an erasure holding the row is waited for and then leaves no row.
      if (!(await lockPseudonymMapping(transaction, view.reidentification.pseudonym))) {
        const closing = await readReidentification(transaction, { reidentificationId, lock: "update" });
        if (closing !== undefined)
          await closeReidentification(transaction, { view: closing, reason: "subject_erased" });
        return "erased";
      }
      let userId: string;
      try {
        // Takes the subject lock and checks the erasure journal before the mapping.
        ({ userId } = valueOf(
          await context.pseudonymizer.reidentify({
            sql: pseudonymSqlOf(transaction),
            tenantId: transaction.tenantId,
            pseudonym: view.reidentification.pseudonym,
            approval: approvalRequestOf(view.approval),
            requester,
          }),
        ));
      } catch (error) {
        if (!(error instanceof FundusError)) throw error;
        if (error.code === "pseudonym_not_found") {
          const closing = await readReidentification(transaction, { reidentificationId, lock: "update" });
          if (closing !== undefined)
            await closeReidentification(transaction, { view: closing, reason: "subject_erased" });
          return "erased";
        }
        if (error.code === "approval_already_used") throw revealRefused("already_revealed");
        if (error.code === "reidentification_not_approved") throw revealRefused("reveal_window_closed");
        throw error;
      }
      // Under the subject lock: the permissions, then the state and the deadline once more, so
      // a reveal that waited past its window, behind a sweep or a revocation discloses nothing.
      // Every refusal throws, which rolls back the approval's use; the deadline is read last,
      // after the slow permission check, and its time is the one the reveal records.
      if (!(await canReidentify(context))) throw fundusErrorOf(notFoundError("The re-identification"));
      const locked = await readReidentification(transaction, { reidentificationId, lock: "update" });
      if (locked === undefined) throw fundusErrorOf(notFoundError("The re-identification"));
      const now = new Date();
      const lateRefusal = revealRefusalOf(locked, { requesterId: requester.id, now: now.getTime() });
      if (lateRefusal !== undefined) throw lateRefusal;
      const row = await updateReidentification(transaction, {
        reidentificationId,
        from: ["approved"],
        changes: { status: "revealed", revealedAt: now, closedAt: now },
        dueAt: null,
      });
      if (row === undefined) throw revealRefused("already_revealed");
      await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
        type: "mcp-gateway.pseudonym.reidentified",
        actor: requester,
        data: { approvalId: row.approvalId },
      });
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
      return { view: { ...view, reidentification: row, dueAt: null }, userId, clients };
    },
  );
  if (revealed === undefined) throw fundusErrorOf(notFoundError("The re-identification"));
  if (revealed === "erased") throw subjectErased();
  if (revealed === "restored") throw reidentificationRestored();
  const displayName = await displayNameOf(context, revealed.userId);
  return {
    ...createResourceResult({
      status: 200,
      resource: reidentificationResourceOf(revealed.view),
      meta: { identity: { userId: revealed.userId, displayName, clients: revealed.clients } },
    }),
    headers: { "Cache-Control": "no-store" },
  };
}
