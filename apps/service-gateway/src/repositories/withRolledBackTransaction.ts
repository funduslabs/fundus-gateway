import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { ITenantTransactionContext } from "../interfaces/ITenantTransactionContext.ts";
import { withTenantTransaction } from "./withTenantTransaction.ts";

/**
 * Runs work in a transaction of the caller's tenant that is always rolled
 * back, and returns its value: for a read through a function that may write,
 * of which nothing may stay.
 *
 * @param context - The request's context with its database and verified caller.
 * @param work - The work, given the tenant transaction.
 * @returns The value of the work, or the error of the work or of the transaction.
 */
export async function withRolledBackTransaction<TValue>(
  context: ITenantTransactionContext,
  work: (transaction: ITenantTransaction) => Promise<IResult<TValue, IRequestError>>,
): Promise<IResult<TValue, IRequestError>> {
  const outcome: { result?: IResult<TValue, IRequestError> } = {};
  // A transaction rolls back on an error only, so a success of the work ends it with this one.
  const rollback: IRequestError = { code: "internal", detail: "The request could not be completed." };
  const ended = await withTenantTransaction(
    context,
    async (transaction): Promise<IResult<never, IRequestError>> => {
      outcome.result = await work(transaction);
      return outcome.result.isOk ? err(rollback) : outcome.result;
    },
  );
  if (!ended.isOk && ended.error !== rollback) return ended;
  return outcome.result?.isOk === true ? ok(outcome.result.value) : err(rollback);
}
