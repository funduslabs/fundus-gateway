import type { BackgroundTenantTransactionInput } from "./interfaces/BackgroundTenantTransactionInput.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";

/**
 * Runs background work of one tenant (storing a ZedToken the outbox
 * dispatcher received) in a transaction of that tenant, like
 * `withTenantTransaction`. The tenant comes from a row the gateway wrote in
 * a tenant transaction, never from a request; requests use
 * `withTenantTransaction`.
 */
export function withBackgroundTenantTransaction<TResult>(
  context: DatabaseContext,
  input: BackgroundTenantTransactionInput<TResult>,
): Promise<TResult> {
  return runTenantTransaction(context, input);
}
