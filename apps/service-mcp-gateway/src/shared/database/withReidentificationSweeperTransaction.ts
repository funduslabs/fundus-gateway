import { sql } from "drizzle-orm";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "./interfaces/GatewayTransaction.ts";
import { reidentificationSweeperSetting } from "./reidentificationSweeperSetting.ts";

/**
 * Runs work of the re-identification sweeper in a transaction marked with
 * `app.reidentification_sweeper` (`SET LOCAL`), which the row-level
 * security of `reidentifications_deadline` admits to the deadlines of every
 * tenant, for reading only. No other table has a policy for it, so the
 * transaction sees no other tenant row; each deadline is then handled in a
 * transaction of its row's tenant.
 */
export function withReidentificationSweeperTransaction<TResult>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<TResult>,
): Promise<TResult> {
  return context.database.transaction(async (database) => {
    await database.execute(sql`select set_config(${reidentificationSweeperSetting}, 'on', true)`);
    return work(database);
  });
}
