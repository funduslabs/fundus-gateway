import { sql } from "drizzle-orm";
import { boolean, check, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";

/**
 * The state of the tenant and of its gateway as the platform's events last
 * reported them: at most one row per tenant, whose id is the tenant id.
 * Each half keeps the time of the event it comes from, so an older event
 * that arrives late changes nothing. The tenant's background work is paused
 * while the tenant is not `active` or the gateway is disabled for it.
 * Without a row both are taken to be active, as the platform admits the
 * tenant's requests only then.
 */
export const lifecycleTenantState = mcpGatewaySchema.table(
  "lifecycle_tenant_state",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The tenant id again, so the key is composite like every tenant table's. */
    id: text("id").notNull(),
    /** `status` of the last `platform.tenant.updated`, e.g. `active` or `suspended`; `null` before the first. */
    tenantStatus: text("tenant_status"),
    /** `occurredAt` of that event. */
    tenantStatusAt: timestamp("tenant_status_at", { withTimezone: true }),
    /** Whether the last `platform.product.enabled` or `.disabled` of the gateway enabled it; `null` before the first. */
    productEnabled: boolean("product_enabled"),
    /** `occurredAt` of that event. */
    productEnabledAt: timestamp("product_enabled_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    check("lifecycle_tenant_state_id_is_tenant", sql`id = tenant_id`),
    tenantIsolationPolicy(),
  ],
);
