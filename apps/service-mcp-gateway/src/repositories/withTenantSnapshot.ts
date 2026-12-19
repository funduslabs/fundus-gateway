import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../interfaces/TenantTransaction.ts";
import type { TenantTransactionContext } from "../interfaces/TenantTransactionContext.ts";
import { runTenantTransaction } from "./runTenantTransaction.ts";

/**
 * Runs reads of one request in a read-only transaction of the caller's
 * tenant on one snapshot (`repeatable read`), so several statements, such
 * as a count and the list beside it, see the same rows.
 */
export function withTenantSnapshot<TValue, TError extends RequestError>(
  context: TenantTransactionContext,
  work: (transaction: TenantTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | RequestError>> {
  return runTenantTransaction(context, { tenantId: context.caller.tenantId, work, snapshot: true });
}
