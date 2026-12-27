import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { pseudonymSqlOf } from "../../../repositories/pseudonymSqlOf.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * The actor of a person's connection event:
 * the person by the pseudonym the audit gives them (`psn_…` as id),
 * assigned in the transaction that writes the event, never by their id.
 *
 * @param context - The caller, who is the person, and the pseudonymizer that assigns the pseudonym.
 * @param transaction - The tenant transaction that writes the event.
 * @returns The `user` actor with the pseudonym as ID, or the error of assigning the pseudonym.
 */
export async function connectionActorOf(
  context: Pick<IRequestContext, "caller" | "pseudonymizer">,
  transaction: ITenantTransaction,
): Promise<IResult<{ readonly type: "user"; readonly id: string }, IRequestError>> {
  const id = await context.pseudonymizer.assign({
    sql: pseudonymSqlOf(transaction),
    tenantId: transaction.tenantId,
    userId: context.caller.principal.id,
  });
  return id.isOk ? ok({ type: "user", id: id.value }) : err(requestErrorOfStack(id.error));
}
