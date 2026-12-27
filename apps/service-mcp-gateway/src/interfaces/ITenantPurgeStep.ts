import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "./IApplicationContext.ts";
import type { ITenantTransaction } from "./ITenantTransaction.ts";

/**
 * A module's step of the tenant purge: deletes one batch of the module's
 * rows of the transaction's tenant and returns how many it deleted, `0`
 * once the module holds none. The purge runs it in transactions of its
 * own until it returns `0`, in the order of `lifecycleOrder`.
 */
export interface ITenantPurgeStep {
  (context: IApplicationContext, transaction: ITenantTransaction): Promise<IResult<number, IRequestError>>;
}
