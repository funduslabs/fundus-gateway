import { type SQL, sql } from "drizzle-orm";

/**
 * The advisory lock key of a tenant's writers: every request
 * transaction holds it shared, the start of a tenant purge takes it
 * exclusive, so the purge begins only after every request admitted before
 * it has ended, and every later one sees the purge record.
 *
 * @param tenantId - The ID of the tenant whose writers the lock guards.
 * @returns The SQL expression of the 64-bit lock key.
 */
export function tenantWritersLockKey(tenantId: string): SQL {
  return sql`hashtextextended(${`fundus-tenant-writers:${tenantId}`}, 0)`;
}
