import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { sql } from "drizzle-orm";
import type { DatabaseContext } from "../interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "../interfaces/GatewayTransaction.ts";
import { runTransaction } from "./runTransaction.ts";
import { reidentificationSweeperSetting } from "../constants/reidentificationSweeperSetting.ts";

/**
 * Runs work of the re-identification sweeper in a transaction marked with
 * `app.reidentification_sweeper` (`SET LOCAL`), which the row-level
 * security of `reidentifications_deadline` admits to the deadlines of every
 * tenant, for reading only. No other table has a policy for it, so the
 * transaction sees no other tenant row; each deadline is then handled in a
 * transaction of its row's tenant.
 * It rolls back on `err(…)` (`runTransaction`).
 */
export function withReidentificationSweeperTransaction<TValue, TError extends RequestError>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | RequestError>> {
  return runTransaction(context.database, async (database) => {
    await database.execute(sql`select set_config(${reidentificationSweeperSetting}, 'on', true)`);
    return work(database);
  });
}
