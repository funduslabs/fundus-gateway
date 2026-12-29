import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { pseudonymSqlOf } from "../../../repositories/pseudonymSqlOf.ts";
import { withRolledBackTransaction } from "../../../repositories/withRolledBackTransaction.ts";

/** Users looked up in one transaction, which holds their subject locks: a call of theirs waits for it. */
const BATCH_SIZE = 20;

/**
 * The pseudonyms of some users, for counting only: they leave the gateway in
 * no answer, event or log. `@fundusstack/server-sdk/pseudonymization` offers
 * no lookup by user id, so `assign` finds them in transactions that are
 * rolled back: a user without a pseudonym gets none, and the random one of
 * the attempt matches no record. A user who was erased is left out.
 *
 * @param context - The request, with the pseudonymizer and the database.
 * @param userIds - The ids of the users, sorted, so that concurrent requests take the locks in one order.
 * @returns The pseudonyms, or the error of a lookup.
 */
export async function findPseudonyms(
  context: IRequestContext,
  userIds: readonly string[],
): Promise<IResult<readonly string[], IRequestError>> {
  const pseudonyms: string[] = [];
  for (let start = 0; start < userIds.length; start += BATCH_SIZE) {
    const batch = userIds.slice(start, start + BATCH_SIZE);
    const found = await withRolledBackTransaction(context, (transaction) =>
      pseudonymsOfBatch(context, transaction, batch),
    );
    if (!found.isOk) return found;
    pseudonyms.push(...found.value);
  }
  return ok(pseudonyms);
}

/** The pseudonyms of one batch, without those of erased users. */
async function pseudonymsOfBatch(
  context: IRequestContext,
  transaction: ITenantTransaction,
  userIds: readonly string[],
): Promise<IResult<readonly string[], IRequestError>> {
  const pseudonyms: string[] = [];
  for (const userId of userIds) {
    const { tenantId } = transaction;
    const assigned = await context.pseudonymizer.assign({
      sql: pseudonymSqlOf(transaction),
      tenantId,
      userId,
    });
    if (assigned.isOk) pseudonyms.push(assigned.value);
    else if (assigned.error.code !== "pseudonym_subject_erased")
      return err(requestErrorOfStack(assigned.error));
  }
  return ok(pseudonyms);
}
