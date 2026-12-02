import { sql } from "drizzle-orm";
import { check, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";

/**
 * The gateway of a tenant: at most one row per tenant, whose id is the
 * tenant id, like its SpiceDB object `mcp_gateway/gateway:<tenantId>`
 * (ADR 0001 §2), which servers point to and the person kill switch is set on.
 */
export const gatewayTenant = mcpGatewaySchema.table(
  "gateway_tenant",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The gateway's id: the tenant id. */
    id: text("id").notNull(),
    /** ZedToken of the last relationship write of the gateway object, for later checks (ADR G-0011 §7.4.9). */
    zedToken: text("zed_token"),
    /** When the gateway was provisioned. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the row last changed. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    check("gateway_tenant_id_is_tenant", sql`id = tenant_id`),
    tenantIsolationPolicy(),
  ],
);
