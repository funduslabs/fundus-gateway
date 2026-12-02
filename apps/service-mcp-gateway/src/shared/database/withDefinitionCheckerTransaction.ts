import { sql } from "drizzle-orm";
import { definitionCheckerSetting } from "./definitionCheckerSetting.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "./interfaces/GatewayTransaction.ts";

/**
 * Runs work of the definition checker in a transaction marked with
 * `app.definition_checker` (`SET LOCAL`), which the row-level security of
 * `servers_definition_check` admits to the schedule of every tenant. No
 * other table has a policy for it, so the transaction sees no other tenant
 * row; each check then runs in a transaction of its row's tenant.
 */
export function withDefinitionCheckerTransaction<TResult>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<TResult>,
): Promise<TResult> {
  return context.database.transaction(async (database) => {
    await database.execute(sql`select set_config(${definitionCheckerSetting}, 'on', true)`);
    return work(database);
  });
}
