import { type SQL, sql } from "drizzle-orm";

/**
 * The advisory lock key of whether a tenant's definition checks are paused:
 * a change of the pause holds it exclusive, a new definition check holds it
 * shared, so it is inserted wholly before or after the change. Nothing
 * pauses the checks at the moment; later the tenant's state will (FUN-178).
 */
export function definitionChecksLockKey(tenantId: string): SQL {
  return sql`hashtextextended(${`fundus-definition-checks:${tenantId}`}, 0)`;
}
