import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { sql } from "drizzle-orm";
import { SECRET_BINDING_SWEEPER_SETTING } from "../constants/SECRET_BINDING_SWEEPER_SETTING.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";
import { runTransaction } from "./runTransaction.ts";

/**
 * Runs work of the sweeper of secret bindings in a transaction marked with
 * `app.secret_binding_sweeper` (`SET LOCAL`), which the row-level security
 * of `gateway_tenant` admits to read, never to write, the rows of every
 * tenant. It rolls back on `err(…)` (`runTransaction`).
 *
 * @param context - The database context whose pool runs the transaction.
 * @param work - The sweeper's work, given the marked transaction.
 * @returns The work's result, or the error of the work or of the transaction.
 */
export function withSecretBindingSweeperTransaction<TValue, TError extends IRequestError>(
  context: IDatabaseContext,
  work: (database: IGatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | IRequestError>> {
  return runTransaction(context.database, async (database) => {
    await database.execute(sql`select set_config(${SECRET_BINDING_SWEEPER_SETTING}, 'on', true)`);
    return work(database);
  });
}
