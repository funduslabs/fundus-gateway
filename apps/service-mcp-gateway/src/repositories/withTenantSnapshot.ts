import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { ITenantTransactionContext } from "../interfaces/ITenantTransactionContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";

/**
 * Runs reads of one request in a read-only transaction of the caller's
 * tenant on one snapshot (`repeatable read`), so several statements, such
 * as a count and the list beside it, see the same rows.
 *
 * @param context - The request's context with its database and verified caller.
 * @param work - The reads, given the tenant transaction.
 * @returns The work's result, or the error of the work or of the transaction.
 */
export function withTenantSnapshot<TValue, TError extends IRequestError>(
  context: ITenantTransactionContext,
  work: (transaction: ITenantTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | IRequestError>> {
  return runTenantTransaction(context, { tenantId: context.caller.tenantId, work, isSnapshot: true });
}
