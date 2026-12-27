import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { sql } from "drizzle-orm";
import { DEFINITION_CHECKER_SETTING } from "../constants/DEFINITION_CHECKER_SETTING.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";
import { runTransaction } from "./runTransaction.ts";

/**
 * Runs work of the definition checker in a transaction marked with
 * `app.definition_checker` (`SET LOCAL`), which the row-level security of
 * `servers_definition_check` admits to the schedule of every tenant. No
 * other table has a policy for it, so the transaction sees no other tenant
 * row; each check then runs in a transaction of its row's tenant.
 * It rolls back on `err(…)` (`runTransaction`).
 *
 * @param context - The database context whose pool runs the transaction.
 * @param work - The checker's work, given the marked transaction.
 * @returns The work's result, or the error of the work or of the transaction.
 */
export function withDefinitionCheckerTransaction<TValue, TError extends IRequestError>(
  context: IDatabaseContext,
  work: (database: IGatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | IRequestError>> {
  return runTransaction(context.database, async (database) => {
    await database.execute(sql`select set_config(${DEFINITION_CHECKER_SETTING}, 'on', true)`);
    return work(database);
  });
}
