import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";

/**
 * The actor of a person's connection event (ADR 0003 §2.4, ADR 0025 §10):
 * the person by the pseudonym the audit gives them, assigned in the
 * transaction that writes the event, never by their id.
 */
export async function connectionActorOf(
  context: Pick<RequestContext, "caller" | "pseudonymizer">,
  transaction: TenantTransaction,
): Promise<{ readonly type: "user"; readonly id: string; readonly pseudonymous: true }> {
  const id = await context.pseudonymizer.assign({
    sql: pseudonymSqlOf(transaction),
    tenantId: transaction.tenantId,
    userId: context.caller.principal.id,
  });
  return { type: "user", id, pseudonymous: true };
}
