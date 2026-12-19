import { foreignKey, index, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { uuidV7IdCheck } from "../../../shared/database/uuidV7IdCheck.ts";

/**
 * An authorization a person started at a target system and has not
 * completed yet. Its `state` lives only in the
 * authorization URL; the row makes it usable once (completing deletes it,
 * and an expired one counts as used) and only while the server keeps the
 * URL and configuration it was started for. Removed with its server.
 */
export const connectionsAuthorization = mcpGatewaySchema.table(
  "connections_authorization",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7, the id of the `connection-authorizations` resource. */
    id: text("id").notNull(),
    /** The id of the authorization inside its `state`, given back by the OAuth client on the callback. */
    stateId: text("state_id").notNull(),
    /** The person who started it; only they complete it. */
    principalId: text("principal_id").notNull(),
    /** The server whose target system the person authorizes at. */
    serverId: text("server_id").notNull(),
    /** The server's URL when it was started; it completes only while the server keeps it. */
    serverUrl: text("server_url").notNull(),
    /** The server's `credential_updated_at` when it was started: its OAuth configuration then. */
    configuredAt: timestamp("configured_at", { withTimezone: true }),
    /** When its `state` stops being accepted. */
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** When it was started. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("connections_authorization"),
    uniqueIndex("connections_authorization_state").on(table.tenantId, table.stateId),
    index("connections_authorization_expiry").on(table.tenantId, table.expiresAt),
    foreignKey({
      name: "connections_authorization_server",
      columns: [table.tenantId, table.serverId],
      foreignColumns: [serversServer.tenantId, serversServer.id],
    }).onDelete("cascade"),
    tenantIsolationPolicy(),
  ],
);
