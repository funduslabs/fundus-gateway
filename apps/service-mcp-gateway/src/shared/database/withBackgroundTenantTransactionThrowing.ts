import { ok } from "@fundusstack/core";
import { rethrownValueOf } from "../results/rethrownValueOf.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import type { TenantTransaction } from "./interfaces/TenantTransaction.ts";
import { withBackgroundTenantTransaction } from "./withBackgroundTenantTransaction.ts";

/**
 * `withBackgroundTenantTransaction` for code that still throws: the work's thrown error
 * rolls back and is thrown again as it was. Goes once every domain returns
 * results (FUN-261).
 */
export async function withBackgroundTenantTransactionThrowing<TResult>(
  context: DatabaseContext,
  input: { readonly tenantId: string; readonly work: (transaction: TenantTransaction) => Promise<TResult> },
): Promise<TResult> {
  return rethrownValueOf(
    await withBackgroundTenantTransaction(context, {
      tenantId: input.tenantId,
      work: async (transaction) => ok(await input.work(transaction)),
    }),
  );
}
