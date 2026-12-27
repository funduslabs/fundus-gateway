import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { sql } from "drizzle-orm";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";
import { runTransaction } from "./runTransaction.ts";
import { OUTBOX_DISPATCHER_SETTING } from "../constants/OUTBOX_DISPATCHER_SETTING.ts";

/**
 * Runs work of the outbox dispatcher in a transaction marked with
 * `app.outbox_dispatcher` (`SET LOCAL`), which the outbox's row-level
 * security admits to the messages of every tenant. No other table has a
 * policy for it, so the transaction sees no other tenant row.
 * It rolls back on `err(…)` (`runTransaction`).
 *
 * @param context - The database context whose pool runs the transaction.
 * @param work - The dispatcher's work, given the marked transaction.
 * @returns The work's result, or the error of the work or of the transaction.
 */
export function withOutboxDispatcherTransaction<TValue, TError extends IRequestError>(
  context: IDatabaseContext,
  work: (database: IGatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | IRequestError>> {
  return runTransaction(context.database, async (database) => {
    await database.execute(sql`select set_config(${OUTBOX_DISPATCHER_SETTING}, 'on', true)`);
    return work(database);
  });
}
