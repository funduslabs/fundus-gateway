import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "./TenantTransaction.ts";

/** An open read-only snapshot of a tenant, from `openTenantSnapshot`. */
export interface TenantSnapshot {
  /** Runs reads in the snapshot; a failed query is the cause of a `500` `internal`, without its statement and parameters. */
  readonly read: <TValue>(
    work: (transaction: TenantTransaction) => Promise<TValue>,
  ) => Promise<IResult<TValue, RequestError>>;
  /** Ends the snapshot and returns its connection to the pool of exports. */
  readonly close: () => void;
}
