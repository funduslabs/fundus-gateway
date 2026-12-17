import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { AuditContext } from "../interfaces/AuditContext.ts";
import type { AuditedCall } from "../interfaces/AuditedCall.ts";
import type { CallDecision } from "../interfaces/CallDecision.ts";
import type { CallEnding } from "../interfaces/CallEnding.ts";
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
 */
export async function recordCall(
  context: AuditContext,
  input: { readonly call: AuditedCall; readonly decision: CallDecision; readonly ending: CallEnding },
): Promise<IResult<void, RequestError>> {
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
