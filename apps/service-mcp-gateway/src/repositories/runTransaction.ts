import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { connectionTimedOut } from "../errors/connectionTimedOut.ts";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import type { PgTransactionConfig } from "drizzle-orm/pg-core";
import type { IGatewayDatabase } from "../interfaces/IGatewayDatabase.ts";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";

/** The driver's code for a transaction that got no connection within the pool's time limit; it never began. */
const QUEUE_TIMEOUT = "QUEUE_TIMEOUT";

/**
 * Runs work in a transaction of the database: it commits when the work
 * returns `ok(…)` and rolls back when it returns `err(…)`, whose error is
 * then the result. A failure of a query or anything else the work throws
 * rolls back too and is the cause of a `500` `internal`, without the query's
 * parameters (`requestErrorOf`), so a caller can still tell a violated key
 * by the cause. A transaction that gets no connection in time is
 * `503` `database_unavailable` and counted. The work never opens another
 * transaction of the same database: enough of them at once would wait for
 * each other's connections.
 * @param database - The database or pool.
 * @param work - The reads and writes.
 * @param config - Isolation level and access mode, read committed by default.
 * @returns The value of the work, or why it failed.
 */
export async function runTransaction<TValue, TError extends IRequestError>(
  database: IGatewayDatabase,
  work: (transaction: IGatewayTransaction) => Promise<IResult<TValue, TError>>,
  config?: PgTransactionConfig,
): Promise<IResult<TValue, TError | IRequestError>> {
  // The refusal of the work, kept here because Drizzle rolls back only on a thrown error.
  const outcome: { refusal?: TError } = {};
  const committed = await attempt(() =>
    database.transaction(async (transaction) => {
      const result = await work(transaction);
      if (result.isOk) return result.value;
      outcome.refusal = result.error;
      return transaction.rollback();
    }, config),
  );
  if (committed.isOk) return ok(committed.value);
  if (outcome.refusal !== undefined) return err(outcome.refusal);
  const { error } = committed;
  if (error instanceof Error && "code" in error && error.code === QUEUE_TIMEOUT) {
    database.connectionTimeouts.add();
    return err(connectionTimedOut(error));
  }
  return err(requestErrorOf(error));
}
