import { sql } from "drizzle-orm";
import { auditSweeperSetting } from "./auditSweeperSetting.ts";
import type { DatabaseContext } from "./interfaces/DatabaseContext.ts";
import type { GatewayTransaction } from "./interfaces/GatewayTransaction.ts";

/**
 * Runs work of the audit sweeper in a transaction marked with
 * `app.audit_sweeper` (`SET LOCAL`), which the row-level security of
 * `audit_record` admits to read, never to write, the records of every
 * tenant. Each stale record is then finalised in a transaction of its
 * tenant.
 */
export function withAuditSweeperTransaction<TResult>(
  context: DatabaseContext,
  work: (database: GatewayTransaction) => Promise<TResult>,
): Promise<TResult> {
  return context.database.transaction(async (database) => {
    await database.execute(sql`select set_config(${auditSweeperSetting}, 'on', true)`);
    return work(database);
  });
}
