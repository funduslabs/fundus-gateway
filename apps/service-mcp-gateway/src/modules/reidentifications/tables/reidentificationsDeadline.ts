import { sql } from "drizzle-orm";
import { foreignKey, index, pgPolicy, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { reidentificationsRequest } from "./reidentificationsRequest.ts";

/**
 * When an open re-identification is closed unless something happens first
 * (ADR 0003 §3.4): 7 days after the request while it waits for a decision,
 * the reveal window after its approval; at once when it was requested
 * before a recorded database restore. One row per open request, deleted
 * when it leaves `requested` or `approved`. Kept apart from the request and
 * holding ids and times only, so the sweeper, which reads the deadlines of
 * every tenant, sees nothing else; each one is closed in a transaction of
 * its tenant.
 */
export const reidentificationsDeadline = mcpGatewaySchema.table(
  "reidentifications_deadline",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The open re-identification, `rid_…`. */
    reidentificationId: text("reidentification_id").notNull(),
    /** From when on it is closed. */
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    /** When it was requested, so a request older than a recorded restore is closed (ADR 0027 §6). */
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.reidentificationId] }),
    foreignKey({
      name: "reidentifications_deadline_request",
      columns: [table.tenantId, table.reidentificationId],
      foreignColumns: [reidentificationsRequest.tenantId, reidentificationsRequest.id],
    }).onDelete("cascade"),
    index("reidentifications_deadline_due").on(table.dueAt),
    tenantIsolationPolicy(),
    pgPolicy("reidentification_sweeper", {
      as: "permissive",
      for: "select",
      using: sql`current_setting('app.reidentification_sweeper', true) = 'on'`,
    }),
  ],
);
