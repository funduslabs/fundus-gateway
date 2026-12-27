import { type SQL, sql } from "drizzle-orm";

/**
 * The advisory lock key of a tenant's client numbers: a transaction that
 * numbers a new client holds it, so two new clients never take the same
 * number.
 *
 * @param tenantId - The ID of the tenant whose client numbers the lock guards.
 * @returns The SQL expression of the 64-bit lock key.
 */
export function auditClientsLockKey(tenantId: string): SQL {
  return sql`hashtextextended(${`fundus-audit-clients:${tenantId}`}, 0)`;
}
