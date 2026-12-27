import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../repositories/withTenantTransaction.ts";
import type { IAuditContext } from "../interfaces/IAuditContext.ts";
import type { IAuditedCall } from "../interfaces/IAuditedCall.ts";
import type { ICallDecision } from "../interfaces/ICallDecision.ts";
import type { IOpenCallRecord } from "../interfaces/IOpenCallRecord.ts";
import { insertAuditRecord } from "../repositories/insertAuditRecord.ts";
import { insertInFlight } from "../repositories/insertInFlight.ts";
import { principalOf } from "./principalOf.ts";
import { recordValuesOf } from "./recordValuesOf.ts";

/**
 * Writes the `in_flight` record of an admitted call before its first
 * upstream request (step 9), with the pseudonym assigned in
 * the same transaction, so every call that reaches a target
 * system has a record, and its deadline for the sweeper. Its final state
 * comes with `finishCallRecord`; a call is no event. Fails when it cannot be written, also
 * with `pseudonym_subject_erased`; the call is then not forwarded.
 *
 * @param context - The audit context: caller, pseudonymizer, configuration and tenant transaction.
 * @param input - The admitted call and the decision it was admitted under.
 * @returns The open record with its ID and the principal it names, or the error of the failed write.
 */
export async function openCallRecord(
  context: IAuditContext,
  input: { readonly call: IAuditedCall; readonly decision: ICallDecision },
): Promise<IResult<IOpenCallRecord, IRequestError>> {
  const { call, decision } = input;
  return withTenantTransaction(context, async (transaction) => {
    const principalResult = await principalOf(context, transaction);
    if (!principalResult.isOk) return principalResult;
    const principal = principalResult.value;
    const rowWritten = await insertAuditRecord(
      transaction,
      recordValuesOf(context, { principal, call, decision }),
    );
    if (!rowWritten.isOk) return rowWritten;
    const row = rowWritten.value;
    // The longest the upstream request may take, plus the sweeper's grace.
    const { upstream, audit } = context.config;
    await insertInFlight(transaction, {
      recordId: row.id,
      expiresAt: new Date(Date.now() + upstream.timeout + audit.sweeper.grace),
    });
    return ok({ id: row.id, principal, call, decision });
  });
}
