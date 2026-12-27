import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../repositories/withTenantTransaction.ts";
import type { IAuditContext } from "../interfaces/IAuditContext.ts";
import type { ICallDecision } from "../interfaces/ICallDecision.ts";
import type { ICallEnding } from "../interfaces/ICallEnding.ts";
import type { IOpenCallRecord } from "../interfaces/IOpenCallRecord.ts";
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
 *
 * @param context - The audit context whose tenant transaction writes the record.
 * @param input - The open record, the decision the call ended under, and how it ended.
 * @returns Ok once committed, an `internal` error when the record is no longer in flight or the write failed.
 */
export async function finishCallRecord(
  context: IAuditContext,
  input: { readonly record: IOpenCallRecord; readonly decision: ICallDecision; readonly ending: ICallEnding },
): Promise<IResult<void, IRequestError>> {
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
