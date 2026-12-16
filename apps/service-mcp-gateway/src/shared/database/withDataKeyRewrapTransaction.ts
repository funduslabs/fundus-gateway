import { sql } from "drizzle-orm";
import { dataKeyRewrapSetting } from "./dataKeyRewrapSetting.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "./interfaces/GatewayTransaction.ts";

/**
 * Runs work of the data key rewrap in a transaction marked with
 * `app.data_key_rewrap` (`SET LOCAL`), which the row-level security of
 * `secrets_data_key` admits to read, never to write, the keys of every
 * tenant. Each tenant's keys are then wrapped again in a transaction of
 * that tenant.
 */
export function withDataKeyRewrapTransaction<TResult>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<TResult>,
): Promise<TResult> {
  return context.database.transaction(async (database) => {
    await database.execute(sql`select set_config(${dataKeyRewrapSetting}, 'on', true)`);
    return work(database);
  });
}
