import { sql } from "drizzle-orm";
import { boolean, check, index, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "./mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "./tenantIsolationPolicy.ts";
import { uuidV7IdCheck } from "./uuidV7IdCheck.ts";

/**
 * The record of one changed gateway setting: who changed it, when, and
 * from which value to which. Rows are only added, and go with the tenant.
 */
export const settingsChange = mcpGatewaySchema.table(
  "settings_change",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** The changed attribute of the `settings` resource. */
    setting: text("setting").$type<"isSecondApproverRequired">().notNull(),
    /** Its value before the change. */
    previousValue: boolean("previous_value").notNull(),
    /** Its value after the change. */
    newValue: boolean("new_value").notNull(),
    /** `user` or `service_account` that changed it. */
    changedByType: text("changed_by_type").notNull(),
    /** Their id. */
    changedById: text("changed_by_id").notNull(),
    /** When it was changed. */
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("settings_change"),
    index("settings_change_changed").on(table.tenantId, table.changedAt, table.id),
    check("settings_change_setting", sql`setting in ('isSecondApproverRequired')`),
    check("settings_change_changed_by_type", sql`changed_by_type in ('user', 'service_account')`),
    tenantIsolationPolicy(),
  ],
);
