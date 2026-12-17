import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";
import { requestErrorOfStack } from "../../../shared/results/requestErrorOfStack.ts";

/**
 * The pseudonym of a user being erased, found in a transaction before the
 * erasure's. `@fundusstack/pseudonymization` offers no lookup
 * by user id, so `assign` finds it under the subject lock; for a user who
 * never had one it writes a mapping row that the erasure's `forget` deletes. `undefined` when the user was erased before (a
 * redelivery after the journal entry) or the tenant is being purged: then
 * no pseudonym leads to the person any more.
 */
export async function pseudonymOfErasedUser(
  context: Pick<ApplicationContext, "pseudonymizer">,
  transaction: TenantTransaction,
  userId: string,
): Promise<IResult<string | undefined, RequestError>> {
  const assigned = await context.pseudonymizer.assign({
    sql: pseudonymSqlOf(transaction),
    tenantId: transaction.tenantId,
    userId,
  });
  if (assigned.isOk) return assigned;
  const { code } = assigned.error;
  if (code === "pseudonym_subject_erased" || code === "tenant_purged") return ok(undefined);
  return err(requestErrorOfStack(assigned.error));
}
