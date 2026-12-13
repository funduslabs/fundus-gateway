import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { AuditContext } from "../interfaces/AuditContext.ts";
import type { CallDecision } from "../interfaces/CallDecision.ts";
import type { CallEnding } from "../interfaces/CallEnding.ts";
import type { OpenCallRecord } from "../interfaces/OpenCallRecord.ts";
import { deleteInFlight } from "../repositories/deleteInFlight.ts";
import { finishAuditRecord } from "../repositories/finishAuditRecord.ts";
import { finalValuesOf } from "./finalValuesOf.ts";

/**
 * Writes the final state of an `in_flight` record and removes it from
 * `audit_in_flight` in one transaction (ADR 0002 §8.1): `decision` is the
 * one the call was admitted under, or a refusal after the upstream request
 * (ADR 0003 §1). A call is no event: it goes only to the audit log. The
 * outcome reaches the client only after this committed.
 * Throws when it cannot be written, or when the record is no longer
 * `in_flight`; the caller then tells the client the call may have run.
 */
export async function finishCallRecord(
  context: AuditContext,
  input: { readonly record: OpenCallRecord; readonly decision: CallDecision; readonly ending: CallEnding },
): Promise<void> {
  const { record, decision, ending } = input;
  await withTenantTransaction(context, async (transaction) => {
    const row = await finishAuditRecord(transaction, record.id, finalValuesOf(record.call, decision, ending));
    if (row === undefined) throw new Error("The audit record is no longer in flight.");
    await deleteInFlight(transaction, record.id);
  });
}
