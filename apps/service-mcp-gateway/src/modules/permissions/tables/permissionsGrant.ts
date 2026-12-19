import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { serversTool } from "../../servers/tables/serversTool.ts";
import { uuidV7IdCheck } from "../../../shared/database/uuidV7IdCheck.ts";

/**
 * A grant: the record of one relationship the gateway
 * wrote into SpiceDB, `mcp_gateway/server:<server>#<access>_grantee@<subject>`
 * or `mcp_gateway/tool:<tool>#grantee@<subject>`. SpiceDB decides access;
 * the row is what the API shows and revokes. It goes with its server or
 * tool, whose removal deletes the relationship by filter.
 */
export const permissionsGrant = mcpGatewaySchema.table(
  "permissions_grant",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** The server granted on, or the server of the tool granted on. */
    serverId: text("server_id").notNull(),
    /** The tool granted on; `null` for a grant on the whole server. */
    toolId: text("tool_id"),
    /** `tools`, `prompts`, `resources` or `sampling`; `tools` on a tool. */
    access: text("access").notNull(),
    /** `user`, `service_account` or `team`. */
    subjectType: text("subject_type").notNull(),
    /** The user, service account or team of the platform. */
    subjectId: text("subject_id").notNull(),
    /** A team grant that reaches the members of its subteams too (`team#all_members`). */
    includeSubteams: boolean("include_subteams").notNull(),
    /** `user` or `service_account` that granted it. */
    grantedByType: text("granted_by_type").notNull(),
    /** The granting principal's id. */
    grantedById: text("granted_by_id").notNull(),
    /** When it was granted. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /**
     * When its revocation was asked for; the row stays, `revoking`, until
     * SpiceDB confirmed the deletion of the relationship, so a revocation
     * the outbox could not apply is never lost.
     */
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("permissions_grant"),
    // One row per relationship: granting it twice is a conflict.
    unique("permissions_grant_relationship")
      .on(
        table.tenantId,
        table.serverId,
        table.toolId,
        table.access,
        table.subjectType,
        table.subjectId,
        table.includeSubteams,
      )
      .nullsNotDistinct(),
    foreignKey({
      name: "permissions_grant_server",
      columns: [table.tenantId, table.serverId],
      foreignColumns: [serversServer.tenantId, serversServer.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "permissions_grant_tool",
      columns: [table.tenantId, table.toolId],
      foreignColumns: [serversTool.tenantId, serversTool.id],
    }).onDelete("cascade"),
    check("permissions_grant_access", sql`access in ('tools', 'prompts', 'resources', 'sampling')`),
    check("permissions_grant_tool_access", sql`tool_id is null or access = 'tools'`),
    check("permissions_grant_subject_type", sql`subject_type in ('user', 'service_account', 'team')`),
    check("permissions_grant_subteams", sql`subject_type = 'team' or not include_subteams`),
    tenantIsolationPolicy(),
  ],
);
