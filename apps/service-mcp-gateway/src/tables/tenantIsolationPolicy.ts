import { sql } from "drizzle-orm";
import { type PgPolicy, pgPolicy } from "drizzle-orm/pg-core";

/**
 * The row-level security policy every tenant table has:
 * rows are visible and writable only when their `tenant_id` is the tenant
 * of the current transaction (`app.tenant_id`, see `tenantIdSetting`).
 * Without a tenant transaction no row matches. Each tenant table also
 * needs `FORCE ROW LEVEL SECURITY`, which Drizzle Kit does not write: add it
 * to the migration by hand.
 *
 * @returns The permissive policy `tenant_isolation` for every command.
 */
export function tenantIsolationPolicy(): PgPolicy {
  const sameTenant = sql`tenant_id = current_setting('app.tenant_id', true)`;
  return pgPolicy("tenant_isolation", {
    as: "permissive",
    for: "all",
    using: sameTenant,
    withCheck: sameTenant,
  });
}
