import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { sql } from "drizzle-orm";
import { DATA_KEY_REWRAP_SETTING } from "../constants/DATA_KEY_REWRAP_SETTING.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";
import { runTransaction } from "./runTransaction.ts";

/**
 * Runs work of the data key rewrap in a transaction marked with
 * `app.data_key_rewrap` (`SET LOCAL`), which the row-level security of
 * `secrets_data_key` admits to read, never to write, the keys of every
 * tenant. Each tenant's keys are then wrapped again in a transaction of
 * that tenant.
 * It rolls back on `err(…)` (`runTransaction`).
 *
 * @param context - The database context whose pool runs the transaction.
 * @param work - The rewrap's work, given the marked transaction.
 * @returns The work's result, or the error of the work or of the transaction.
 */
export function withDataKeyRewrapTransaction<TValue, TError extends IRequestError>(
  context: IDatabaseContext,
  work: (database: IGatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | IRequestError>> {
  return runTransaction(context.database, async (database) => {
    await database.execute(sql`select set_config(${DATA_KEY_REWRAP_SETTING}, 'on', true)`);
    return work(database);
  });
}
