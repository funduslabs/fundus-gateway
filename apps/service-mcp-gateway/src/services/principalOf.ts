import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { pseudonymSqlOf } from "../repositories/pseudonymSqlOf.ts";
import { clientNumberOf } from "../repositories/clientNumberOf.ts";
import type { IAuditContext } from "../interfaces/IAuditContext.ts";
import type { ICaller } from "../interfaces/ICaller.ts";
import type { ICallPrincipal } from "../interfaces/ICallPrincipal.ts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import { SESSION_CLIENT_ID } from "../constants/SESSION_CLIENT_ID.ts";

/**
 * Who a call's record names: a user by the pseudonym
 * `assign` gives them in this transaction, the one that writes the call's
 * first row, never by their id; a service account by its id. The client
 * acting for them gets its number in the tenant in the same transaction; a
 * browser session is recorded by its `client_id` without a number. Fails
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
  const read = await clientOf(caller, transaction);
  if (!read.isOk) return read;
  const client = read.value;
  if (caller.principal.type === "service_account") {
    return ok({ type: "service_account", id: caller.principal.id, ...client });
  }
  const pseudonym = await context.pseudonymizer.assign({
    sql: pseudonymSqlOf(transaction),
    tenantId: transaction.tenantId,
    userId: caller.principal.id,
  });
  if (!pseudonym.isOk) return err(requestErrorOfStack(pseudonym.error));
  return ok({ type: "user", id: pseudonym.value, ...client });
}

/**
 * What the record holds of the client.
 *
 * @param caller - The caller of the call.
 * @param transaction - The tenant transaction that numbers a new client.
 * @returns The acting client with its number, the browser session without one, nothing for a service account of its own, or the error of the number.
 */
async function clientOf(
  caller: ICaller,
  transaction: ITenantTransaction,
): Promise<IResult<Pick<ICallPrincipal, "clientId" | "clientNumber">, IRequestError>> {
  if (caller.isConsoleSession) return ok({ clientId: SESSION_CLIENT_ID });
  if (caller.actingClientId === undefined) return ok({});
  const clientNumber = await clientNumberOf(transaction, caller.actingClientId);
  if (!clientNumber.isOk) return clientNumber;
  return ok({ clientId: caller.actingClientId, clientNumber: clientNumber.value });
}
