import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { pseudonymSqlOf } from "../../../repositories/pseudonymSqlOf.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * The pseudonym of a user being erased, found in a transaction before the
 * erasure's. `@fundusstack/server-sdk/pseudonymization` offers no lookup
 * by user id, so `assign` finds it under the subject lock; for a user who
 * never had one it writes a mapping row that the erasure's `forget` deletes. `undefined` when the user was erased before (a
 * redelivery after the journal entry) or the tenant is being purged: then
 * no pseudonym leads to the person any more.
 *
 * @param context - The pseudonymizer that assigns the pseudonym.
 * @param transaction - The tenant transaction to find the pseudonym in, before the erasure's.
 * @param userId - The platform's ID of the user being erased.
 * @returns The pseudonym, or undefined if the user was erased before or the tenant is being purged.
 */
export async function pseudonymOfErasedUser(
  context: Pick<IApplicationContext, "pseudonymizer">,
  transaction: ITenantTransaction,
  userId: string,
): Promise<IResult<string | undefined, IRequestError>> {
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
