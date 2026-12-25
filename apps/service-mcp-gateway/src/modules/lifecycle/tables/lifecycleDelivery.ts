import { sql } from "drizzle-orm";
import { index, pgPolicy, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../tables/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../tables/tenantIsolationPolicy.ts";

/** Whether the transaction is one of the sweeper of handled deliveries. */
const isSweeper = sql`current_setting('app.lifecycle_sweeper', true) = 'on'`;

/**
 * A platform event the gateway handled, by its `webhook-id`,
 * which is the event id: written in the transaction of its effect, so a
 * delivery that arrives again is accepted without being handled twice.
 * Kept for `DELIVERY_RETENTION_DAYS`, far beyond the platform's retries:
 * the sweeper of handled deliveries (`app.lifecycle_sweeper`) reads and
 * deletes the older ones of every tenant, and no other.
 */
export const lifecycleDelivery = mcpGatewaySchema.table(
  "lifecycle_delivery",
  {
    /** The tenant of the event. */
    tenantId: text("tenant_id").notNull(),
    /** `webhook-id` of the delivery, the platform's event id (`evt_…`). */
    webhookId: text("webhook_id").notNull(),
    /** The event type, e.g. `user.deleted`. */
    eventType: text("event_type").notNull(),
    /** When the gateway handled it. */
    handledAt: timestamp("handled_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.webhookId] }),
    index("lifecycle_delivery_handled").on(table.tenantId, table.handledAt),
    tenantIsolationPolicy(),
    pgPolicy("lifecycle_sweeper_select", { as: "permissive", for: "select", using: isSweeper }),
    pgPolicy("lifecycle_sweeper_delete", { as: "permissive", for: "delete", using: isSweeper }),
    // Restrictive, so it holds beside the policies above: a policy takes no parameter, so the days of
    // `DELIVERY_RETENTION_DAYS` are written out.
    pgPolicy("lifecycle_sweeper_age", {
      as: "restrictive",
      for: "all",
      using: sql`current_setting('app.lifecycle_sweeper', true) is distinct from 'on' or handled_at < now() - interval '30 days'`,
      withCheck: sql`true`,
    }),
  ],
);
