import { sql } from "drizzle-orm";
import { boolean, check, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";

/**
 * Whether the tenant's license of the gateway gave access when the gateway
 * last read it after a `license.*` event (ADR 0032 §4): at most one row per
 * tenant, whose id is the tenant id. Without a row it is taken to give
 * access, as the platform admits the tenant's requests only then.
 */
export const lifecycleLicense = mcpGatewaySchema.table(
  "lifecycle_license",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The tenant id again, so the key is composite like every tenant table's. */
    id: text("id").notNull(),
    /** `trial`, `active` or `cancelled` before its end: the tenant's background work runs. */
    access: boolean("access").notNull(),
    /** When the gateway last read the license. */
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    check("lifecycle_license_id_is_tenant", sql`id = tenant_id`),
    tenantIsolationPolicy(),
  ],
);
