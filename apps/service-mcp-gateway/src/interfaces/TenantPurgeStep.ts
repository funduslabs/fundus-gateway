import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ApplicationContext } from "./ApplicationContext.ts";
import type { TenantTransaction } from "./TenantTransaction.ts";

/**
 * A module's step of the tenant purge: deletes one batch of the module's
 * rows of the transaction's tenant and returns how many it deleted, `0`
 * once the module holds none. The purge runs it in transactions of its
 * own until it returns `0`, in the order of `lifecycleOrder`.
 */
export type TenantPurgeStep = (
  context: ApplicationContext,
  transaction: TenantTransaction,
) => Promise<IResult<number, RequestError>>;
