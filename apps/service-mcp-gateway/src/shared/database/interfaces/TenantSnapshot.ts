import type { TenantTransaction } from "./TenantTransaction.ts";

/** An open read-only snapshot of a tenant, from `openTenantSnapshot`. */
export interface TenantSnapshot {
  /** Runs reads in the snapshot; a failed one comes back without its statement and parameters. */
  readonly read: <TResult>(work: (transaction: TenantTransaction) => Promise<TResult>) => Promise<TResult>;
  /** Ends the snapshot and returns its connection to the pool of exports. */
  readonly close: () => void;
}
