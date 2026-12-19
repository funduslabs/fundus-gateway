import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../interfaces/TenantTransaction.ts";
import type { TenantTransactionContext } from "../interfaces/TenantTransactionContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";

/**
 * Runs the work of one request in a transaction of the caller's tenant,
 * taken from the verified platform JWT only: sets
 * `app.tenant_id` for this transaction only (`SET LOCAL`), so row-level
 * security admits only that tenant's rows, and commits the data change and
 * its outbox messages together. A tenant whose data is being purged is
 * refused (`503` `tenant_purging`). It rolls back on `err(…)`. Services own
 * this call; repositories get the transaction.
 */
export function withTenantTransaction<TValue, TError extends RequestError>(
  context: TenantTransactionContext,
  work: (transaction: TenantTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | RequestError>> {
  return runTenantTransaction(context, { tenantId: context.caller.tenantId, work, refusePurging: true });
}
