import { ok } from "@fundusstack/core";
import { rethrownValueOf } from "../results/rethrownValueOf.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "./interfaces/GatewayTransaction.ts";
import { withAuditSweeperTransaction } from "./withAuditSweeperTransaction.ts";

/**
 * `withAuditSweeperTransaction` for code that still throws: the work's thrown error
 * rolls back and is thrown again as it was. Goes once every domain returns
 * results (FUN-261).
 */
export async function withAuditSweeperTransactionThrowing<TResult>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<TResult>,
): Promise<TResult> {
  return rethrownValueOf(
    await withAuditSweeperTransaction(context, async (database) => ok(await work(database))),
  );
}
