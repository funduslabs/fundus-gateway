import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { sql } from "drizzle-orm";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";
import { runTransaction } from "./runTransaction.ts";
import { REIDENTIFICATION_SWEEPER_SETTING } from "../constants/REIDENTIFICATION_SWEEPER_SETTING.ts";

/**
 * Runs work of the re-identification sweeper in a transaction marked with
 * `app.reidentification_sweeper` (`SET LOCAL`), which the row-level
 * security of `reidentifications_deadline` admits to the deadlines of every
 * tenant, for reading only. No other table has a policy for it, so the
 * transaction sees no other tenant row; each deadline is then handled in a
 * transaction of its row's tenant.
 * It rolls back on `err(…)` (`runTransaction`).
 *
 * @param context - The database context whose pool runs the transaction.
 * @param work - The sweeper's work, given the marked transaction.
 * @returns The work's result, or the error of the work or of the transaction.
 */
export function withReidentificationSweeperTransaction<TValue, TError extends IRequestError>(
  context: IDatabaseContext,
  work: (database: IGatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | IRequestError>> {
  return runTransaction(context.database, async (database) => {
    await database.execute(sql`select set_config(${REIDENTIFICATION_SWEEPER_SETTING}, 'on', true)`);
    return work(database);
  });
}
