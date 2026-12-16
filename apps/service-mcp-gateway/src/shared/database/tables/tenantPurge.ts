import { sql } from "drizzle-orm";
import { check, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../tenantIsolationPolicy.ts";

/**
 * A tenant whose data the gateway is purging after `platform.tenant.purge_due`
 * or `platform.product.purge_due`: at most one row per tenant, whose id is the
 * tenant id, written before the first deletion and removed after the last.
 * While it exists, every request of the tenant is refused, so nothing
 * writes new tenant data. A request reads it right after setting its
 * tenant, in the same round trip (`runTenantTransaction`).
 */
export const tenantPurge = mcpGatewaySchema.table(
  "tenant_purge",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The tenant id again, so the key is composite like every tenant table's. */
    id: text("id").notNull(),
    /** When the purge started, reported as `dataRetainedUntil` of `mcp-gateway.tenant_data.purged`. */
    dataRetainedUntil: timestamp("data_retained_until", { withTimezone: true }).notNull(),
    /** When the purge started. */
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    /** The delivery that runs the purge now: each batch checks it still holds it. */
    leaseToken: text("lease_token").notNull(),
    /** Until when that delivery holds the purge; renewed with every batch, taken over after it. */
    leasedUntil: timestamp("leased_until", { withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    check("tenant_purge_id_is_tenant", sql`id = tenant_id`),
    tenantIsolationPolicy(),
  ],
);
