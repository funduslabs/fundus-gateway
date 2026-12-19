import { sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { tenantWritersLockKey } from "../../../repositories/tenantWritersLockKey.ts";

/**
 * Waits until every request transaction of the tenant admitted so far has
 * ended, and holds later ones back until this transaction commits
 * (`tenantWritersLockKey`), so none of them writes behind the purge.
 *
 * @param transaction - The tenant transaction that holds the advisory lock.
 */
export async function lockTenantWriters(transaction: ITenantTransaction): Promise<void> {
  await transaction.database.execute(
    sql`select pg_advisory_xact_lock(${tenantWritersLockKey(transaction.tenantId)})`,
  );
}
