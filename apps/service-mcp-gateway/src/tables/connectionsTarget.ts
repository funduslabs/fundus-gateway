import { foreignKey, jsonb, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "./mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "./tenantIsolationPolicy.ts";
import { connectionKeyMovePolicy } from "./connectionKeyMovePolicy.ts";
import { serversServer } from "./serversServer.ts";
import type { IOAuthTarget } from "@fundusstack/server-sdk/secrets";
import type { IStoredOAuthClient } from "../interfaces/IStoredOAuthClient.ts";

/**
 * The target system of an `oauth_per_person` server as the gateway found
 * it: its authorization server and the client the gateway
 * uses there, pre-registered or registered by the gateway (a registered
 * client's secret encrypted), for the server's URL and OAuth configuration
 * at that time and the callback URL the client was made for. A new URL or
 * configuration makes it stale; the next connection finds the target
 * again. Removed with its server. The start reads the tenants of every row
 * (`app.connection_key_move`, never writing) to move the secrets of
 * registered clients from `connections.encryptionKeys` to the data keys.
 */
export const connectionsTarget = mcpGatewaySchema.table(
  "connections_target",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** The server. */
    serverId: text("server_id").notNull(),
    /** The server's URL the target was found for. */
    serverUrl: text("server_url").notNull(),
    /** The server's `credential_updated_at` when the target was found; its OAuth configuration then. */
    configuredAt: timestamp("configured_at", { withTimezone: true }),
    /** The callback URL the authorizations use and a registered client was registered with. */
    redirectUri: text("redirect_uri").notNull(),
    /** The `IOAuthTarget` of `@fundusstack/server-sdk/secrets`: issuer and endpoints. */
    target: jsonb("target").$type<IOAuthTarget>().notNull(),
    /** The `OAuthClientCredentials`: a secret reference or a ciphertext, never a value. */
    client: jsonb("client").$type<IStoredOAuthClient>().notNull(),
    /** When the target was found. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.serverId] }),
    foreignKey({
      name: "connections_target_server",
      columns: [table.tenantId, table.serverId],
      foreignColumns: [serversServer.tenantId, serversServer.id],
    }).onDelete("cascade"),
    tenantIsolationPolicy(),
    connectionKeyMovePolicy(),
  ],
);
