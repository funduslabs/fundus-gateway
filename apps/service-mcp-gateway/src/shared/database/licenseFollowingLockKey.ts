import { type SQL, sql } from "drizzle-orm";

/**
 * The advisory lock key of a tenant's license state (ADR 0032 §4): a
 * `license.*` event holds it exclusive while it reads the license and
 * pauses or resumes the definition checks, a new definition check holds it
 * shared, so it is inserted wholly before or after a change of the pause.
 */
export function licenseFollowingLockKey(tenantId: string): SQL {
  return sql`hashtextextended(${`fundus-lifecycle-license:${tenantId}`}, 0)`;
}
