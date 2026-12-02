import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { AuditContext } from "../interfaces/AuditContext.ts";
import type { AuditedCall } from "../interfaces/AuditedCall.ts";
import type { CallDecision } from "../interfaces/CallDecision.ts";
import type { OpenCallRecord } from "../interfaces/OpenCallRecord.ts";
import { insertAuditRecord } from "../repositories/insertAuditRecord.ts";
import { insertInFlight } from "../repositories/insertInFlight.ts";
import { principalOf } from "./principalOf.ts";
import { recordValuesOf } from "./recordValuesOf.ts";

/**
 * Writes the `in_flight` record of an admitted call before its first
 * upstream request (ADR 0002 §8.1, step 9), with the pseudonym assigned in
 * the same transaction (ADR 0003 §2.1), so every call that reaches a target
 * system has a record, and its deadline for the sweeper. No event yet: the call's one event comes with its
 * final state (`finishCallRecord`). Throws when it cannot be written, also
 * with `pseudonym_subject_erased`; the call is then not forwarded.
 */
export async function openCallRecord(
  context: AuditContext,
  input: { readonly call: AuditedCall; readonly decision: CallDecision },
): Promise<OpenCallRecord> {
  const { call, decision } = input;
  return withTenantTransaction(context, async (transaction) => {
    const principal = await principalOf(context, transaction);
    const row = await insertAuditRecord(transaction, recordValuesOf(context, { principal, call, decision }));
    // The longest the upstream request may take, plus the sweeper's grace (ADR 0022 §1.4).
    const { upstream, audit } = context.config;
    await insertInFlight(transaction, {
      recordId: row.id,
      expiresAt: new Date(Date.now() + upstream.timeout + audit.sweeper.grace),
    });
    return { id: row.id, principal, call, decision };
  });
}
