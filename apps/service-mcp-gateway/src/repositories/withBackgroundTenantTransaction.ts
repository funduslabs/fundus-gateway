import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { BackgroundTenantTransactionInput } from "../interfaces/BackgroundTenantTransactionInput.ts";
import type { DatabaseContext } from "../interfaces/DatabaseContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";

/**
 * Runs background work of one tenant (storing a ZedToken the outbox
 * dispatcher received) in a transaction of that tenant, like
 * `withTenantTransaction`. The tenant comes from a row the gateway wrote in
 * a tenant transaction, never from a request; requests use
 * `withTenantTransaction`. Like a request it holds the tenant writers' lock
 * and is refused while the tenant's data is being purged (`503`
 * `tenant_purging`), so a background job writes nothing behind
 * the purge; the job fails and is retried or dropped with its rows.
 */
export function withBackgroundTenantTransaction<TValue, TError extends RequestError>(
  context: DatabaseContext,
  input: BackgroundTenantTransactionInput<TValue, TError>,
): Promise<IResult<TValue, TError | RequestError>> {
  return runTenantTransaction(context, { ...input, refusePurging: true });
}
