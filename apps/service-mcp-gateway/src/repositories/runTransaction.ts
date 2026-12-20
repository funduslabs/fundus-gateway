import { attempt, err, type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import { requestErrorOf } from "../errors/requestErrorOf.ts";
import type { PgTransactionConfig } from "drizzle-orm/pg-core";
import type { IGatewayDatabase } from "../interfaces/IGatewayDatabase.ts";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";

/**
 * Runs work in a transaction of the database: it commits when the work
 * returns `ok(…)` and rolls back when it returns `err(…)`, whose error is
 * then the result. A failure of a query or anything else the work throws
 * rolls back too and is the cause of a `500` `internal`, without the query's
 * parameters (`requestErrorOf`), so a caller can still tell a violated key
 * by the cause.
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
  return err(outcome.refusal ?? requestErrorOf(committed.error));
}
