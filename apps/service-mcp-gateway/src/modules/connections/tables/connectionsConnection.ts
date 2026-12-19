import { foreignKey, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "../../../shared/database/mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "../../../shared/database/tenantIsolationPolicy.ts";
import { connectionKeyMovePolicy } from "../connectionKeyMovePolicy.ts";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { uuidV7IdCheck } from "../../../shared/database/uuidV7IdCheck.ts";

/**
 * A person's connection to the target system of an `oauth_per_person`
 * server: a usable grant, one per tenant, person and server.
 * The tokens are encrypted with the data key of the tenant
 * and bound to the tenant, the person, the issuer, the client and this row;
 * they never leave the gateway. The connection is used only while the
 * server's URL, issuer and client are the ones it was made for. The person
 * lists and revokes it ("My connections", FUN-109). Removed with its server.
 * The start reads the tenants of every row (`app.connection_key_move`,
 * never writing) to move tokens of `connections.encryptionKeys` to the
 * data keys, each tenant's rows in a transaction of that tenant.
 */
export const connectionsConnection = mcpGatewaySchema.table(
  "connections_connection",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** The person who connected their account. */
    principalId: text("principal_id").notNull(),
    /** The `oauth_per_person` server whose target system the connection reaches. */
    serverId: text("server_id").notNull(),
    /** The server's URL the grant was made for (the protected resource). */
    serverUrl: text("server_url").notNull(),
    /** The authorization server that issued the grant. */
    issuer: text("issuer").notNull(),
    /** The client the grant was issued to. */
    clientId: text("client_id").notNull(),
    /** The access token, encrypted. */
    accessToken: text("access_token").notNull(),
    /** The refresh token, encrypted; `null` when the target issued none. */
    refreshToken: text("refresh_token"),
    /** When the access token expires; `null` when the target did not say. */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    /** The scopes granted, when the target said. */
    scopes: text("scopes").array(),
    /** When the person connected; connecting again starts it anew. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the grant last changed: connected again or refreshed. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the gateway last sent its access token to the target, to the minute; `null` before the first use. */
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("connections_connection"),
    uniqueIndex("connections_connection_person_server").on(table.tenantId, table.principalId, table.serverId),
    foreignKey({
      name: "connections_connection_server",
      columns: [table.tenantId, table.serverId],
      foreignColumns: [serversServer.tenantId, serversServer.id],
    }).onDelete("cascade"),
    tenantIsolationPolicy(),
    connectionKeyMovePolicy(),
  ],
);
