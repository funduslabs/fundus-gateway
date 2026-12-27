import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "./ITenantTransaction.ts";

/** Runs work in a transaction of the connection's tenant: the caller's, or the server row's in the background. */
export interface ITransact {
  /**
   * Runs the work in one transaction.
   * @param work - What to do in the transaction; a failure rolls it back.
   * @returns The outcome of the work.
   */
  <TValue>(
    work: (transaction: ITenantTransaction) => Promise<IResult<TValue, IRequestError>>,
  ): Promise<IResult<TValue, IRequestError>>;
}
