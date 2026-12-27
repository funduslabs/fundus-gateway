import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../repositories/withTenantTransaction.ts";
import type { IAuditContext } from "../interfaces/IAuditContext.ts";
import type { IAuditedCall } from "../interfaces/IAuditedCall.ts";
import type { ICallDecision } from "../interfaces/ICallDecision.ts";
import type { ICallEnding } from "../interfaces/ICallEnding.ts";
import { insertAuditRecord } from "../repositories/insertAuditRecord.ts";
import { finalValuesOf } from "./finalValuesOf.ts";
import { principalOf } from "./principalOf.ts";
import { recordValuesOf } from "./recordValuesOf.ts";

/**
 * Records a call that ends before any upstream request, a refusal above
 * all: in one tenant transaction the pseudonym is assigned,
 * and the final record inserted. A call is no event: it goes
 * only to the audit log. Fails when the call cannot be recorded, also with
 * `pseudonym_subject_erased` for an erased user; the caller then answers
 * without the outcome.
 *
 * @param context - The audit context: caller, pseudonymizer, trace and tenant transaction.
 * @param input - The call, the decision on it, and how it ended.
 * @returns Ok once committed, or the error of the pseudonym or the failed write.
 */
export async function recordCall(
  context: IAuditContext,
  input: { readonly call: IAuditedCall; readonly decision: ICallDecision; readonly ending: ICallEnding },
): Promise<IResult<void, IRequestError>> {
  const { call, decision, ending } = input;
  return withTenantTransaction(context, async (transaction) => {
    const principal = await principalOf(context, transaction);
    if (!principal.isOk) return principal;
    const inserted = await insertAuditRecord(transaction, {
      ...recordValuesOf(context, { principal: principal.value, call, decision }),
      ...finalValuesOf(call, decision, ending),
      state: "final",
    });
    if (!inserted.isOk) return inserted;
    return ok(undefined);
  });
}
