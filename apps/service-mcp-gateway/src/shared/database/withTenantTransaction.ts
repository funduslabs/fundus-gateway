import type { TenantTransaction } from "./interfaces/TenantTransaction.ts";
import type { TenantTransactionContext } from "./interfaces/TenantTransactionContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";

/**
 * Runs the work of one request in a transaction of the caller's tenant,
 * taken from the verified platform JWT only (ADR G-0011 §7.4.1): sets
 * `app.tenant_id` for this transaction only (`SET LOCAL`), so row-level
 * security admits only that tenant's rows, and commits the data change and
 * its outbox messages together. A tenant whose data is being purged is
 * refused (`503` `tenant_purging`, ADR 0032 §5). Services own this call; repositories get
 * the transaction.
 */
export function withTenantTransaction<TResult>(
  context: TenantTransactionContext,
  work: (transaction: TenantTransaction) => Promise<TResult>,
): Promise<TResult> {
  return runTenantTransaction(context, { tenantId: context.caller.tenantId, work, refusePurging: true });
}
