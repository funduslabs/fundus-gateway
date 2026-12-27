import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { ITenantTransactionContext } from "../interfaces/ITenantTransactionContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";

/**
 * Runs the work of one request in a transaction of the caller's tenant,
 * taken from the verified platform JWT only: sets
 * `app.tenant_id` for this transaction only (`SET LOCAL`), so row-level
 * security admits only that tenant's rows, and commits the data change and
 * its outbox messages together. A tenant whose data is being purged is
 * refused (`503` `tenant_purging`). It rolls back on `err(…)`. Services own
 * this call; repositories get the transaction.
 *
 * @param context - The request's context with its database and verified caller.
 * @param work - The request's work, given the tenant transaction.
 * @returns The work's result, or the error of the work, of the transaction or of a refusal.
 */
export function withTenantTransaction<TValue, TError extends IRequestError>(
  context: ITenantTransactionContext,
  work: (transaction: ITenantTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | IRequestError>> {
  return runTenantTransaction(context, {
    tenantId: context.caller.tenantId,
    work,
    shouldRefusePurging: true,
  });
}
