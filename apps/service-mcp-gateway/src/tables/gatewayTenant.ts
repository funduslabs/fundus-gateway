import { sql } from "drizzle-orm";
import { boolean, check, pgPolicy, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "./mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "./tenantIsolationPolicy.ts";

/**
 * The gateway of a tenant: at most one row per tenant, whose id is the
 * tenant id, like its SpiceDB object `mcp_gateway/gateway:<tenantId>`, which servers point to and the person kill switch is set on.
 * The sweeper of secret bindings reads the tenants of every row (`app.secret_binding_sweeper`, never writing).
 */
export const gatewayTenant = mcpGatewaySchema.table(
  "gateway_tenant",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The gateway's id: the tenant id. */
    id: text("id").notNull(),
    /** ZedToken of the last relationship write of the gateway object, for later checks. */
    zedToken: text("zed_token"),
    /**
     * Whether a server or a changed tool needs the approval of a second person (`serverApprovalRuleOf`). A request
     * keeps the policy it was opened with.
     */
    isSecondApproverRequired: boolean("second_approver_required").notNull().default(false),
    /** When the gateway was provisioned. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the row last changed. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    check("gateway_tenant_id_is_tenant", sql`id = tenant_id`),
    tenantIsolationPolicy(),
    pgPolicy("secret_binding_sweeper", {
      as: "permissive",
      for: "select",
      using: sql`current_setting('app.secret_binding_sweeper', true) = 'on'`,
    }),
  ],
);
