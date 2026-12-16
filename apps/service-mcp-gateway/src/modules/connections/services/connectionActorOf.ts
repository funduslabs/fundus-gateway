import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * The actor of a person's connection event:
 * the person by the pseudonym the audit gives them (`psn_…` as id),
 * assigned in the transaction that writes the event, never by their id.
 */
export async function connectionActorOf(
  context: Pick<RequestContext, "caller" | "pseudonymizer">,
  transaction: TenantTransaction,
): Promise<{ readonly type: "user"; readonly id: string }> {
  const id = valueOf(
    await context.pseudonymizer.assign({
      sql: pseudonymSqlOf(transaction),
      tenantId: transaction.tenantId,
      userId: context.caller.principal.id,
    }),
  );
  return { type: "user", id };
}
