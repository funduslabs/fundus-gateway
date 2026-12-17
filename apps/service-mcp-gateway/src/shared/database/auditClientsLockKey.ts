import { type SQL, sql } from "drizzle-orm";

/**
 * The advisory lock key of a tenant's client numbers: a transaction that
 * numbers a new client holds it, so two new clients never take the same
 * number.
 */
export function auditClientsLockKey(tenantId: string): SQL {
  return sql`hashtextextended(${`fundus-audit-clients:${tenantId}`}, 0)`;
}
