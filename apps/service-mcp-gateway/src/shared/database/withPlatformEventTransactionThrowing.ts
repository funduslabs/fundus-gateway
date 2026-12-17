import { ok } from "@fundusstack/core";
import { rethrownValueOf } from "../results/rethrownValueOf.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import type { TenantTransaction } from "./interfaces/TenantTransaction.ts";
import { withPlatformEventTransaction } from "./withPlatformEventTransaction.ts";

/**
 * `withPlatformEventTransaction` for code that still throws: the work's
 * thrown error rolls back and is thrown again as it was. Goes once every
 * domain returns results (FUN-261).
 */
export async function withPlatformEventTransactionThrowing<TResult>(
  context: DatabaseContext,
  input: {
    readonly tenantId: string;
    readonly work: (transaction: TenantTransaction) => Promise<TResult>;
    readonly purge?: boolean;
  },
): Promise<TResult> {
  return rethrownValueOf(
    await withPlatformEventTransaction(context, {
      tenantId: input.tenantId,
      work: async (transaction) => ok(await input.work(transaction)),
      ...(input.purge === undefined ? {} : { purge: input.purge }),
    }),
  );
}
