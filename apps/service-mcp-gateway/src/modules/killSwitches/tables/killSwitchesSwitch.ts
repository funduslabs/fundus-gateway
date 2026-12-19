import { sql } from "drizzle-orm";
import { check, foreignKey, index, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { serversTool } from "../../servers/tables/serversTool.ts";
import { uuidV7IdCheck } from "../../../shared/database/uuidV7IdCheck.ts";

/**
 * A kill switch: the record of the `blocked`
 * relationships the gateway wrote into SpiceDB on a server, a tool or the
 * tenant's gateway for a person, with who triggered and released it, when
 * and why. It stops its target from its trigger until SpiceDB confirmed
 * the deletion of its relationships (`release_applied_at`), and stays as
 * the record afterwards. It goes with its server or tool, whose removal
 * deletes the relationships by filter.
 */
export const killSwitchesSwitch = mcpGatewaySchema.table(
  "kill_switches_switch",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** `server`, `tool` or `person`. */
    scope: text("scope").notNull(),
    /** The stopped server, or the server of the stopped tool; `null` for a person. */
    serverId: text("server_id"),
    /** The stopped tool; `null` unless the scope is `tool`. */
    toolId: text("tool_id"),
    /** `user` or `service_account` of a stopped person; `null` otherwise. */
    personType: text("person_type"),
    /** The stopped user or service account; `null` otherwise. */
    personId: text("person_id"),
    /** Why it was triggered. */
    reason: text("reason").notNull(),
    /** `user` or `service_account` that triggered it. */
    triggeredByType: text("triggered_by_type").notNull(),
    /** The triggering principal's id. */
    triggeredById: text("triggered_by_id").notNull(),
    /** When it was triggered. */
    triggeredAt: timestamp("triggered_at", { withTimezone: true }).notNull().defaultNow(),
    /** Why it was released; `null` while it is active. */
    releaseReason: text("release_reason"),
    /** `user` or `service_account` that released it. */
    releasedByType: text("released_by_type"),
    /** The releasing principal's id. */
    releasedById: text("released_by_id"),
    /** When its release was asked for. */
    releasedAt: timestamp("released_at", { withTimezone: true }),
    /**
     * When SpiceDB confirmed the deletion of its relationships; until then
     * it still stops its target, so a release the outbox could not apply
     * is never lost and never lets a call through early.
     */
    releaseAppliedAt: timestamp("release_applied_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("kill_switches_switch"),
    // One kill switch at a time per target: releasing one never removes the relationship of another.
    uniqueIndex("kill_switches_switch_target")
      .on(table.tenantId, sql`coalesce(${table.toolId}, ${table.serverId}, ${table.personId})`)
      .where(sql`release_applied_at is null`),
    // The call path's question: is this tool, or its server, stopped?
    index("kill_switches_switch_in_effect")
      .on(table.tenantId, table.serverId)
      .where(sql`release_applied_at is null`),
    foreignKey({
      name: "kill_switches_switch_server",
      columns: [table.tenantId, table.serverId],
      foreignColumns: [serversServer.tenantId, serversServer.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "kill_switches_switch_tool",
      columns: [table.tenantId, table.toolId],
      foreignColumns: [serversTool.tenantId, serversTool.id],
    }).onDelete("cascade"),
    check(
      "kill_switches_switch_target_shape",
      sql`(scope = 'server' and server_id is not null and tool_id is null and person_id is null and person_type is null)
        or (scope = 'tool' and server_id is not null and tool_id is not null and person_id is null and person_type is null)
        or (scope = 'person' and server_id is null and tool_id is null and person_id is not null and person_type in ('user', 'service_account'))`,
    ),
    check(
      "kill_switches_switch_release",
      sql`(released_at is null and release_reason is null and released_by_type is null and released_by_id is null and release_applied_at is null)
        or (released_at is not null and release_reason is not null and released_by_type is not null and released_by_id is not null)`,
    ),
    tenantIsolationPolicy(),
  ],
);
