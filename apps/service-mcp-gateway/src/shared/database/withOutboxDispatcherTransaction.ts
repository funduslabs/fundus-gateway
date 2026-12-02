import { sql } from "drizzle-orm";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "./interfaces/GatewayTransaction.ts";
import { outboxDispatcherSetting } from "./outboxDispatcherSetting.ts";

/**
 * Runs work of the outbox dispatcher in a transaction marked with
 * `app.outbox_dispatcher` (`SET LOCAL`), which the outbox's row-level
 * security admits to the messages of every tenant. No other table has a
 * policy for it, so the transaction sees no other tenant row.
 */
export function withOutboxDispatcherTransaction<TResult>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<TResult>,
): Promise<TResult> {
  return context.database.transaction(async (database) => {
    await database.execute(sql`select set_config(${outboxDispatcherSetting}, 'on', true)`);
    return work(database);
  });
}
