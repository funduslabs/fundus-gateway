import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";
import { clientNumberOf } from "../repositories/clientNumberOf.ts";
import type { AuditContext } from "../interfaces/AuditContext.ts";
import type { CallPrincipal } from "../interfaces/CallPrincipal.ts";
import { requestErrorOfStack } from "../../../shared/results/requestErrorOfStack.ts";

/**
 * Who a call's record names: a user by the pseudonym
 * `assign` gives them in this transaction, the one that writes the call's
 * first row, never by their id; a service account by its id. The client
 * acting for them gets its number in the tenant in the same transaction. Fails
 * with `pseudonym_subject_erased` for a user who was erased.
 */
export async function principalOf(
  context: Pick<AuditContext, "caller" | "pseudonymizer">,
  transaction: TenantTransaction,
): Promise<IResult<CallPrincipal, RequestError>> {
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
