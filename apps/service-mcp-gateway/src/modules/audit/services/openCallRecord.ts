import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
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
 * upstream request (step 9), with the pseudonym assigned in
 * the same transaction, so every call that reaches a target
 * system has a record, and its deadline for the sweeper. Its final state
 * comes with `finishCallRecord`; a call is no event. Throws when it cannot be written, also
 * with `pseudonym_subject_erased`; the call is then not forwarded.
 */
export async function openCallRecord(
  context: AuditContext,
  input: { readonly call: AuditedCall; readonly decision: CallDecision },
): Promise<OpenCallRecord> {
  const { call, decision } = input;
  return withTenantTransactionThrowing(context, async (transaction) => {
    const principal = await principalOf(context, transaction);
    const row = await insertAuditRecord(transaction, recordValuesOf(context, { principal, call, decision }));
    // The longest the upstream request may take, plus the sweeper's grace.
    const { upstream, audit } = context.config;
    await insertInFlight(transaction, {
      recordId: row.id,
      expiresAt: new Date(Date.now() + upstream.timeout + audit.sweeper.grace),
    });
    return { id: row.id, principal, call, decision };
  });
}
