import { sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";

/**
 * Lets one change of a person's tour through at a time, also the first one,
 * for which there is no row to lock yet. Ends with the transaction.
 *
 * @param transaction - The tenant transaction that changes the tour.
 * @param userId - The platform's id of the person.
 */
export async function lockTour(transaction: ITenantTransaction, userId: string): Promise<void> {
  const key = `tour:${transaction.tenantId}:${userId}`;
  await transaction.database.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
}
