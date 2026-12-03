import type { TenantTransaction } from "./TenantTransaction.ts";

/**
 * What `withBackgroundTenantTransaction` runs: the tenant of a record the
 * gateway wrote itself and the work inside the transaction.
 */
export interface BackgroundTenantTransactionInput<TResult> {
  /** The tenant, from a row the gateway wrote in a tenant transaction (an outbox message), never from a request. */
  readonly tenantId: string;
  /** Reads and writes of the tenant; the transaction commits when it resolves. */
  readonly work: (transaction: TenantTransaction) => Promise<TResult>;
  /** A read-only transaction on one snapshot (`repeatable read`), for reads that must agree; default read committed. */
  readonly snapshot?: boolean;
}
