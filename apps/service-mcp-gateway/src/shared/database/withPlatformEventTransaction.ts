import type { BackgroundTenantTransactionInput } from "./interfaces/BackgroundTenantTransactionInput.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";

/**
 * Runs the handling of a platform event (ADR 0032) in a transaction of the
 * event's tenant, like `withTenantTransaction`. The tenant comes from an
 * event whose Standard Webhooks signature was verified and whose tenant
 * holds a license of the gateway, never from an unverified request. Like a
 * request it is refused while the tenant's data is being purged (`503`, so
 * the platform delivers it again later), except the purge's own (`purge`).
 */
export function withPlatformEventTransaction<TResult>(
  context: DatabaseContext,
  input: BackgroundTenantTransactionInput<TResult> & { readonly purge?: boolean },
): Promise<TResult> {
  return runTenantTransaction(context, { ...input, refusePurging: input.purge !== true });
}
