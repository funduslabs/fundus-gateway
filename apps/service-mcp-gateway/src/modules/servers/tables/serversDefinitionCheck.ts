import { sql } from "drizzle-orm";
import { boolean, foreignKey, index, pgPolicy, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { serversServer } from "./serversServer.ts";

/**
 * When the definitions of a server were last listed and are checked next, one row per server. Kept apart from `servers_server`, so a
 * check does not change the server's version (`ETag`). It holds ids and times only, so the definition checker, which
 * claims due rows of every tenant (`app.definition_checker`), learns
 * nothing else about a tenant; the check itself runs in a transaction of
 * the row's tenant.
 */
export const serversDefinitionCheck = mcpGatewaySchema.table(
  "servers_definition_check",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The server to check. */
    serverId: text("server_id").notNull(),
    /** When the next check is due. */
    dueAt: timestamp("due_at", { withTimezone: true }).notNull().defaultNow(),
    /** When a discovery or a check last listed every tool; `null` before the first. */
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    /**
     * The claim of the replica that holds the check: a result is applied, and
     * the check rescheduled, only while it is still this claim's. A new claim
     * or a new URL replaces it, so a late result of an older list is dropped.
     */
    leaseToken: text("lease_token"),
    /** Until when the replica that claimed the check holds it. */
    leasedUntil: timestamp("leased_until", { withTimezone: true }),
    /**
     * The tenant's checks are paused: the check is not claimed until they are
     * resumed. They pause while the tenant is not active or the gateway is
     * disabled for it (`followTenantState`).
     */
    paused: boolean("paused").notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.serverId] }),
    foreignKey({
      name: "servers_definition_check_server",
      columns: [table.tenantId, table.serverId],
      foreignColumns: [serversServer.tenantId, serversServer.id],
    }).onDelete("cascade"),
    index("servers_definition_check_due").on(table.dueAt),
    tenantIsolationPolicy(),
    pgPolicy("definition_checker", {
      as: "permissive",
      for: "all",
      using: sql`current_setting('app.definition_checker', true) = 'on'`,
      withCheck: sql`current_setting('app.definition_checker', true) = 'on'`,
    }),
  ],
);
