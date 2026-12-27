import { err, type IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { withPlatformEventTransaction } from "../../../repositories/withPlatformEventTransaction.ts";
import { PURGE_LEASE_MS } from "../constants/PURGE_LEASE_MS.ts";
import type { ITenantPurgeRun } from "../interfaces/ITenantPurgeRun.ts";
import { renewTenantPurge } from "../repositories/renewTenantPurge.ts";

/**
 * `503` `purge_lease_lost`: another delivery took the purge over; it continues there.
 *
 * @returns The request error.
 */
function purgeLeaseLost(): IRequestError {
  return {
    code: "purge_lease_lost",
    detail: "Another delivery continues deleting this organization's data.",
  };
}

/**
 * Runs a step of the purge in a transaction of the purged tenant, only
 * while this delivery still holds the purge: it renews the lease first.
 *
 * @param run - The context, the tenant and the delivery's lease token.
 * @param work - The step.
 * @returns The step's result, or `purge_lease_lost` when another delivery took the purge over.
 */
export function inPurgeLease<TValue>(
  run: ITenantPurgeRun,
  work: (transaction: ITenantTransaction) => Promise<IResult<TValue, IRequestError>>,
): Promise<IResult<TValue, IRequestError>> {
  return withPlatformEventTransaction(run.context, {
    tenantId: run.tenantId,
    isPurge: true,
    work: async (transaction): Promise<IResult<TValue, IRequestError>> => {
      if (!(await renewTenantPurge(transaction, { leaseToken: run.leaseToken, leaseMs: PURGE_LEASE_MS })))
        return err(purgeLeaseLost());
      return work(transaction);
    },
  });
}
