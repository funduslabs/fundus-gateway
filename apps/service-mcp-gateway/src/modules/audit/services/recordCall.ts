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
 * all (ADR 0002 §8.2): in one tenant transaction the pseudonym is assigned,
 * and the final record inserted (ADR 0003 §2). A call is no event: it goes
 * only to the audit log. Throws when the call cannot be recorded, also with
 * `pseudonym_subject_erased` for an erased user; the caller then answers
 * without the outcome.
 */
export async function recordCall(
  context: AuditContext,
  input: { readonly call: AuditedCall; readonly decision: CallDecision; readonly ending: CallEnding },
): Promise<void> {
  const { call, decision, ending } = input;
  await withTenantTransaction(context, async (transaction) => {
    const principal = await principalOf(context, transaction);
    await insertAuditRecord(transaction, {
      ...recordValuesOf(context, { principal, call, decision }),
      ...finalValuesOf(call, decision, ending),
      state: "final",
    });
  });
}
