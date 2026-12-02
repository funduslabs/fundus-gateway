import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";
import type { AuditContext } from "../interfaces/AuditContext.ts";
import type { CallPrincipal } from "../interfaces/CallPrincipal.ts";

/**
 * Who a call's record names (ADR 0003 §2.1, §2.2): a user by the pseudonym
 * `assign` gives them in this transaction, the one that writes the call's
 * first row, never by their id; a service account by its id. Throws
 * `pseudonym_subject_erased` for a user who was erased.
 */
export async function principalOf(
  context: Pick<AuditContext, "caller" | "pseudonymizer">,
  transaction: TenantTransaction,
): Promise<CallPrincipal> {
  const { caller } = context;
  const clientId = caller.actingClientId === undefined ? {} : { clientId: caller.actingClientId };
  if (caller.principal.type === "service_account") {
    return { type: "service_account", id: caller.principal.id, ...clientId };
  }
  const pseudonym = await context.pseudonymizer.assign({
    sql: pseudonymSqlOf(transaction),
    tenantId: transaction.tenantId,
    userId: caller.principal.id,
  });
  return { type: "user", id: pseudonym, ...clientId };
}
