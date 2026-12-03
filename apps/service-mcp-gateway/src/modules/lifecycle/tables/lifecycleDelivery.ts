import { index, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";

/**
 * A platform event the gateway handled (ADR 0032 §1), by its `webhook-id`,
 * which is the event id: written in the transaction of its effect, so a
 * delivery that arrives again is accepted without being handled twice.
 * Kept for `lifecycleDeliveryRetentionMs`, far beyond the platform's
 * retries.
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
  ],
);
