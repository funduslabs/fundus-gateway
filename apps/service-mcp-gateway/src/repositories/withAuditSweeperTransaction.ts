import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { sql } from "drizzle-orm";
import { auditSweeperSetting } from "../constants/auditSweeperSetting.ts";
import type { DatabaseContext } from "../interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "../interfaces/GatewayTransaction.ts";
import { runTransaction } from "./runTransaction.ts";

/**
 * Runs work of the audit sweeper in a transaction marked with
 * `app.audit_sweeper` (`SET LOCAL`), which the row-level security of
 * `audit_record` admits to read, never to write, the records of every
 * tenant. Each stale record is then finalised in a transaction of its
 * tenant.
 * It rolls back on `err(…)` (`runTransaction`).
 */
export function withAuditSweeperTransaction<TValue, TError extends RequestError>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | RequestError>> {
  return runTransaction(context.database, async (database) => {
    await database.execute(sql`select set_config(${auditSweeperSetting}, 'on', true)`);
    return work(database);
  });
}
