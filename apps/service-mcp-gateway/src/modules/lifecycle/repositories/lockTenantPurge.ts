import { sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";

/**
 * Serialises the start and the end of the transaction's tenant purge
 * until the transaction ends: a delivery decides whether to
 * start, take over or skip only after the one finishing it has committed
 * its receipt.
 *
 * @param transaction - The tenant transaction that holds the advisory lock.
 */
export async function lockTenantPurge(transaction: ITenantTransaction): Promise<void> {
  await transaction.database.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`fundus-tenant-purge:${transaction.tenantId}`}, 0))`,
  );
}
