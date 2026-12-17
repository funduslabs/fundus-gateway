import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "./TenantTransaction.ts";

/**
 * What `withBackgroundTenantTransaction` runs: the tenant of a record the
 * gateway wrote itself and the work inside the transaction.
 */
export interface BackgroundTenantTransactionInput<TValue, TError extends RequestError> {
  /** The tenant, from a row the gateway wrote in a tenant transaction (an outbox message), never from a request. */
  readonly tenantId: string;
  /** Reads and writes of the tenant; the transaction commits on `ok(…)` and rolls back on `err(…)`. */
  readonly work: (transaction: TenantTransaction) => Promise<IResult<TValue, TError>>;
  /** A read-only transaction on one snapshot (`repeatable read`), for reads that must agree; default read committed. */
  readonly snapshot?: boolean;
}
