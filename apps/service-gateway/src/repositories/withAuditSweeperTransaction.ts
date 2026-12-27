import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { sql } from "drizzle-orm";
import { AUDIT_SWEEPER_SETTING } from "../constants/AUDIT_SWEEPER_SETTING.ts";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";
import { runTransaction } from "./runTransaction.ts";

/**
 * Runs work of the audit sweeper in a transaction marked with
 * `app.audit_sweeper` (`SET LOCAL`), which the row-level security of
 * `audit_record` admits to read, never to write, the records of every
 * tenant. Each stale record is then finalised in a transaction of its
 * tenant.
 * It rolls back on `err(…)` (`runTransaction`).
 *
 * @param context - The database context whose pool runs the transaction.
 * @param work - The sweeper's work, given the marked transaction.
 * @returns The work's result, or the error of the work or of the transaction.
 */
export function withAuditSweeperTransaction<TValue, TError extends IRequestError>(
  context: IDatabaseContext,
  work: (database: IGatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | IRequestError>> {
  return runTransaction(context.database, async (database) => {
    await database.execute(sql`select set_config(${AUDIT_SWEEPER_SETTING}, 'on', true)`);
    return work(database);
  });
}
