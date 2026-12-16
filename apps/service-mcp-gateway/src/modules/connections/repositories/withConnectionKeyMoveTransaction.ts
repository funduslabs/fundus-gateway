import { sql } from "drizzle-orm";
import type { DatabaseContext } from "../../../shared/database/interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "../../../shared/database/interfaces/GatewayTransaction.ts";
import { connectionKeyMoveSetting } from "../connectionKeyMoveSetting.ts";

/**
 * Runs work of the move to data keys in a transaction marked with
 * `app.connection_key_move` (`SET LOCAL`), which the row-level security of
 * `connections_connection` and `connections_target` admits to read, never
 * to write, the rows of every tenant.
 */
export function withConnectionKeyMoveTransaction<TResult>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<TResult>,
): Promise<TResult> {
  return context.database.transaction(async (database) => {
    await database.execute(sql`select set_config(${connectionKeyMoveSetting}, 'on', true)`);
    return work(database);
  });
}
