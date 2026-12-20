import { err, type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { pseudonymSqlOf } from "../repositories/pseudonymSqlOf.ts";
import { clientNumberOf } from "../repositories/clientNumberOf.ts";
import type { IAuditContext } from "../interfaces/IAuditContext.ts";
import type { ICallPrincipal } from "../interfaces/ICallPrincipal.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";

/**
 * Who a call's record names: a user by the pseudonym
 * `assign` gives them in this transaction, the one that writes the call's
 * first row, never by their id; a service account by its id. The client
 * acting for them gets its number in the tenant in the same transaction. Fails
 * with `pseudonym_subject_erased` for a user who was erased.
 *
 * @param context - The caller and the pseudonymizer.
 * @param transaction - The tenant transaction that writes the call's first row.
 * @returns The principal with the acting client's ID and number, or the error of the pseudonym or client number.
 */
export async function principalOf(
  context: Pick<IAuditContext, "caller" | "pseudonymizer">,
  transaction: ITenantTransaction,
): Promise<IResult<ICallPrincipal, IRequestError>> {
  const { caller } = context;
  const clientNumber =
    caller.actingClientId === undefined
      ? undefined
      : await clientNumberOf(transaction, caller.actingClientId);
  if (clientNumber !== undefined && !clientNumber.isOk) return clientNumber;
  const clientId =
    caller.actingClientId === undefined || clientNumber === undefined
      ? {}
      : { clientId: caller.actingClientId, clientNumber: clientNumber.value };
  if (caller.principal.type === "service_account") {
    return ok({ type: "service_account", id: caller.principal.id, ...clientId });
  }
  const pseudonym = await context.pseudonymizer.assign({
    sql: pseudonymSqlOf(transaction),
    tenantId: transaction.tenantId,
    userId: caller.principal.id,
  });
  if (!pseudonym.isOk) return err(requestErrorOfStack(pseudonym.error));
  return ok({ type: "user", id: pseudonym.value, ...clientId });
}
