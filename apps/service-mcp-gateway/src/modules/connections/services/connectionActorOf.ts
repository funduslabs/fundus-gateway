import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";
import { requestErrorOfStack } from "../../../shared/results/requestErrorOfStack.ts";

/**
 * The actor of a person's connection event:
 * the person by the pseudonym the audit gives them (`psn_…` as id),
 * assigned in the transaction that writes the event, never by their id.
 */
export async function connectionActorOf(
  context: Pick<RequestContext, "caller" | "pseudonymizer">,
  transaction: TenantTransaction,
): Promise<IResult<{ readonly type: "user"; readonly id: string }, RequestError>> {
  const id = await context.pseudonymizer.assign({
    sql: pseudonymSqlOf(transaction),
    tenantId: transaction.tenantId,
    userId: context.caller.principal.id,
  });
  return id.isOk ? ok({ type: "user", id: id.value }) : err(requestErrorOfStack(id.error));
}
