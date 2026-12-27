import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "./ITenantTransaction.ts";

/** An open read-only snapshot of a tenant, from `openTenantSnapshot`. */
export interface ITenantSnapshot {
  /** Runs reads in the snapshot; a failed query is the cause of a `500` `internal`, without its statement and parameters. */
  readonly read: <TValue>(
    work: (transaction: ITenantTransaction) => Promise<TValue>,
  ) => Promise<IResult<TValue, IRequestError>>;
  /** Ends the snapshot and returns its connection to the pool of exports. */
  readonly close: () => void;
}
