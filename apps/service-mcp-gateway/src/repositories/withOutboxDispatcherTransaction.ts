import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { sql } from "drizzle-orm";
import type { DatabaseContext } from "../interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "../interfaces/GatewayTransaction.ts";
import { runTransaction } from "./runTransaction.ts";
import { outboxDispatcherSetting } from "../constants/outboxDispatcherSetting.ts";

/**
 * Runs work of the outbox dispatcher in a transaction marked with
 * `app.outbox_dispatcher` (`SET LOCAL`), which the outbox's row-level
 * security admits to the messages of every tenant. No other table has a
 * policy for it, so the transaction sees no other tenant row.
 * It rolls back on `err(…)` (`runTransaction`).
 */
export function withOutboxDispatcherTransaction<TValue, TError extends RequestError>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | RequestError>> {
  return runTransaction(context.database, async (database) => {
    await database.execute(sql`select set_config(${outboxDispatcherSetting}, 'on', true)`);
    return work(database);
  });
}
