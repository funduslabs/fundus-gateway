import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { sql } from "drizzle-orm";
import { LIFECYCLE_SWEEPER_SETTING } from "../constants/LIFECYCLE_SWEEPER_SETTING.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";
import { withOutboxDispatcherTransaction } from "./withOutboxDispatcherTransaction.ts";

/**
 * Runs work of the sweeper of handled deliveries in a transaction marked
 * with `app.lifecycle_sweeper` (`SET LOCAL`), which the row-level security
 * of `lifecycle_delivery` admits to read and delete, never to write, the
 * deliveries of every tenant that are older than 30 days. It is also a
 * transaction of the outbox dispatcher, for the messages a deleted tenant
 * left. It rolls back on `err(…)` (`runTransaction`).
 *
 * @param context - The database context whose pool runs the transaction.
 * @param work - The sweeper's work, given the marked transaction.
 * @returns The work's result, or the error of the work or of the transaction.
 */
export function withLifecycleSweeperTransaction<TValue, TError extends IRequestError>(
  context: IDatabaseContext,
  work: (database: IGatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | IRequestError>> {
  return withOutboxDispatcherTransaction(context, async (database) => {
    await database.execute(sql`select set_config(${LIFECYCLE_SWEEPER_SETTING}, 'on', true)`);
    return work(database);
  });
}
