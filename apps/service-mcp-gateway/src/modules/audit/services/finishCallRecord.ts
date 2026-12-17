import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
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
 * `audit_in_flight` in one transaction: `decision` is the
 * one the call was admitted under, or a refusal after the upstream request. A call is no event: it goes only to the audit log. The
 * outcome reaches the client only after this committed.
 * Fails when it cannot be written, or when the record is no longer
 * `in_flight`; the caller then tells the client the call may have run.
 */
export async function finishCallRecord(
  context: AuditContext,
  input: { readonly record: OpenCallRecord; readonly decision: CallDecision; readonly ending: CallEnding },
): Promise<IResult<void, RequestError>> {
  const { record, decision, ending } = input;
  return withTenantTransaction(context, async (transaction) => {
    const row = await finishAuditRecord(transaction, record.id, finalValuesOf(record.call, decision, ending));
    if (row === undefined) {
      return err({
        code: "internal",
        detail: "The request could not be completed.",
        cause: new Error("The audit record is no longer in flight."),
      });
    }
    await deleteInFlight(transaction, record.id);
    return ok(undefined);
  });
}
