import { type SQL, sql } from "drizzle-orm";

/**
 * The advisory lock key of whether a tenant's definition checks are paused:
 * a change of the pause holds it exclusive, a new definition check holds it
 * shared, so it is inserted wholly before or after the change.
 *
 * @param tenantId - The ID of the tenant whose pause the lock guards.
 * @returns The SQL expression of the 64-bit lock key.
 */
export function definitionChecksLockKey(tenantId: string): SQL {
  return sql`hashtextextended(${`fundus-definition-checks:${tenantId}`}, 0)`;
}
