import { ok } from "@fundusstack/core";
import { rethrownValueOf } from "../results/rethrownValueOf.ts";
import type { TenantTransaction } from "./interfaces/TenantTransaction.ts";
import type { TenantTransactionContext } from "./interfaces/TenantTransactionContext.ts";
import { withTenantTransaction } from "./withTenantTransaction.ts";

/**
 * `withTenantTransaction` for code that still throws: the work's thrown error
 * rolls back and is thrown again as it was. Goes once every domain returns
 * results (FUN-261).
 */
export async function withTenantTransactionThrowing<TResult>(
  context: TenantTransactionContext,
  work: (transaction: TenantTransaction) => Promise<TResult>,
): Promise<TResult> {
  return rethrownValueOf(
    await withTenantTransaction(context, async (transaction) => ok(await work(transaction))),
  );
}
