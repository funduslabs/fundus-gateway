import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { sql } from "drizzle-orm";
import { dataKeyRewrapSetting } from "../constants/dataKeyRewrapSetting.ts";
import type { DatabaseContext } from "../interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "../interfaces/GatewayTransaction.ts";
import { runTransaction } from "./runTransaction.ts";

/**
 * Runs work of the data key rewrap in a transaction marked with
 * `app.data_key_rewrap` (`SET LOCAL`), which the row-level security of
 * `secrets_data_key` admits to read, never to write, the keys of every
 * tenant. Each tenant's keys are then wrapped again in a transaction of
 * that tenant.
 * It rolls back on `err(…)` (`runTransaction`).
 */
export function withDataKeyRewrapTransaction<TValue, TError extends RequestError>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<IResult<TValue, TError>>,
): Promise<IResult<TValue, TError | RequestError>> {
  return runTransaction(context.database, async (database) => {
    await database.execute(sql`select set_config(${dataKeyRewrapSetting}, 'on', true)`);
    return work(database);
  });
}
