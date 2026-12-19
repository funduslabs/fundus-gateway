import { sql } from "drizzle-orm";
import type { IDatabaseContext } from "../../../interfaces/IDatabaseContext.ts";
import type { IGatewayTransaction } from "../../../interfaces/IGatewayTransaction.ts";
import { CONNECTION_KEY_MOVE_SETTING } from "../constants/CONNECTION_KEY_MOVE_SETTING.ts";

/**
 * Runs work of the move to data keys in a transaction marked with
 * `app.connection_key_move` (`SET LOCAL`), which the row-level security of
 * `connections_connection` and `connections_target` admits to read, never
 * to write, the rows of every tenant.
 *
 * @param context - The database to open the transaction on.
 * @param work - The work to run with the marked transaction.
 * @returns What the work returns, once the transaction committed.
 */
export function withConnectionKeyMoveTransaction<TResult>(
  context: IDatabaseContext,
  work: (database: IGatewayTransaction) => Promise<TResult>,
): Promise<TResult> {
  return context.database.transaction(async (database) => {
    await database.execute(sql`select set_config(${CONNECTION_KEY_MOVE_SETTING}, 'on', true)`);
    return work(database);
  });
}
