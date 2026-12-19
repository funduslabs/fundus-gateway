import { sql } from "drizzle-orm";
import { boolean, check, integer, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { mcpGatewaySchema } from "./mcpGatewaySchema.ts";
import { tenantIsolationPolicy } from "./tenantIsolationPolicy.ts";
import { uuidV7IdCheck } from "./uuidV7IdCheck.ts";
import type { CREDENTIAL_INJECTIONS } from "../constants/CREDENTIAL_INJECTIONS.ts";
import type { CREDENTIAL_MODES } from "../constants/CREDENTIAL_MODES.ts";
import type { OAUTH_CLIENT_AUTH_METHODS } from "../constants/OAUTH_CLIENT_AUTH_METHODS.ts";

/**
 * A remote MCP server registered in the gateway, like its SpiceDB object
 * `mcp_gateway/server:<id>`. Its tools are `servers_tool`, the
 * schedule of its definition checks `servers_definition_check`.
 */
export const serversServer = mcpGatewaySchema.table(
  "servers_server",
  {
    /** The tenant the row belongs to. */
    tenantId: text("tenant_id").notNull(),
    /** UUIDv7. */
    id: text("id").notNull(),
    /** Display name. */
    name: text("name").notNull(),
    /** What the server offers; empty when none was given. */
    description: text("description").notNull().default(""),
    /** The MCP endpoint (Streamable HTTP). */
    url: text("url").notNull(),
    /** Prefix of the exposed names of its tools and prompts, unique per tenant and immutable. */
    prefix: text("prefix").notNull(),
    /** Who is responsible for the server: `user` or `team`. */
    ownerType: text("owner_type").notNull(),
    /** The owning user or team of the platform. */
    ownerId: text("owner_id").notNull(),
    /** How the target system is reached; set at registration. */
    credentialMode: text("credential_mode").$type<(typeof CREDENTIAL_MODES)[number]>().notNull(),
    /**
     * The secret reference (`vault://…`, `azkv://…`) of a `secret_reference`
     * or `dynamic_secret` server, never a value; `null` until configured.
     */
    credentialReference: text("credential_reference"),
    /**
     * The secret of a `stored_secret` server, encrypted with the data key of
     * its tenant and bound to the server and its URL (`storedSecretOf`); never
     * answered or logged. `null` until configured, and again once the URL changes.
     */
    credentialSecret: text("credential_secret"),
    /** How the credential is sent: `authorization_bearer` or `header`; set with the reference or the secret. */
    credentialInjection: text("credential_injection").$type<(typeof CREDENTIAL_INJECTIONS)[number]>(),
    /** The header of `header` injection. */
    credentialHeaderName: text("credential_header_name"),
    /**
     * The authorization server of an `oauth_per_person` server, for a target
     * without Protected Resource Metadata; `null` discovers it.
     */
    oauthIssuer: text("oauth_issuer"),
    /** The client registered at the target beforehand; `null` registers one (Dynamic Client Registration). */
    oauthClientId: text("oauth_client_id"),
    /** The secret reference of the pre-registered client's secret, never a value; `null` for a public client. */
    oauthClientSecretReference: text("oauth_client_secret_reference"),
    /**
     * The pre-registered client's secret, stored instead of a reference:
     * encrypted with the data key of the tenant and bound to the tenant,
     * the issuer and the client id. Written once, never answered.
     */
    oauthClientSecret: text("oauth_client_secret"),
    /** How the pre-registered client authenticates at the token endpoint. */
    oauthClientAuthMethod:
      text("oauth_client_auth_method").$type<(typeof OAUTH_CLIENT_AUTH_METHODS)[number]>(),
    /** The scopes to ask for; `null` asks for the target's. */
    oauthScopes: text("oauth_scopes").array(),
    /** When the credential configuration last changed; `null` until it is first configured. */
    credentialUpdatedAt: timestamp("credential_updated_at", { withTimezone: true }),
    /** `discovery_pending` until its tools are discovered, then `pending_approval`, `approved`, `rejected` or `blocked`. */
    status: text("status").notNull(),
    /** Why the server was last blocked or unblocked; `null` without a reason or once the status changed otherwise. */
    statusReason: text("status_reason"),
    /**
     * Observe mode: tool calls are evaluated and
     * recorded, not enforced. Mirrors `server#observed` in SpiceDB; the call
     * path admits a call without `tool#call` only while both say so.
     */
    isObserved: boolean("observed").notNull().default(false),
    /** What lets a pending discovery run, while the status is `discovery_pending`. */
    discoveryNextStep: text("discovery_next_step"),
    /** When the tools were last discovered. */
    discoveredAt: timestamp("discovered_at", { withTimezone: true }),
    /** `user` or `service_account` that registered the server, whose connection an `oauth_per_person` discovery uses. */
    registeredByType: text("registered_by_type").notNull(),
    /** The registering principal's id. */
    registeredById: text("registered_by_id").notNull(),
    /** The catalog template the server was registered from; `null` without one. */
    templateId: text("template_id"),
    /** The template's version at registration. */
    templateVersion: integer("template_version"),
    /** ZedToken of the last relationship write of the server object. */
    zedToken: text("zed_token"),
    /** When the server was registered. */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** When the row last changed. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenantId, table.id] }),
    uuidV7IdCheck("servers_server"),
    uniqueIndex("servers_server_prefix").on(table.tenantId, table.prefix),
    check("servers_server_owner_type", sql`owner_type in ('user', 'team')`),
    check(
      "servers_server_credential_mode",
      sql`credential_mode in ('none', 'secret_reference', 'dynamic_secret', 'stored_secret', 'oauth_per_person')`,
    ),
    check(
      "servers_server_credential_reference",
      sql`credential_reference is null or credential_mode in ('secret_reference', 'dynamic_secret')`,
    ),
    check(
      "servers_server_credential_secret",
      sql`credential_secret is null or credential_mode = 'stored_secret'`,
    ),
    check(
      "servers_server_credential_injection",
      sql`(credential_reference is null and credential_secret is null) = (credential_injection is null) and (credential_injection is null or credential_injection in ('authorization_bearer', 'header')) and (coalesce(credential_injection, '') = 'header') = (credential_header_name is not null)`,
    ),
    check(
      "servers_server_oauth",
      sql`credential_mode = 'oauth_per_person' or (oauth_issuer is null and oauth_client_id is null and oauth_scopes is null)`,
    ),
    check(
      "servers_server_oauth_client",
      sql`(oauth_client_id is null) = (oauth_client_auth_method is null) and (oauth_client_auth_method is null or oauth_client_auth_method in ('client_secret_basic', 'client_secret_post', 'none')) and (coalesce(oauth_client_auth_method, 'none') = 'none') = (oauth_client_secret_reference is null and oauth_client_secret is null) and (oauth_client_secret_reference is null or oauth_client_secret is null)`,
    ),
    check(
      "servers_server_status",
      sql`status in ('discovery_pending', 'pending_approval', 'approved', 'rejected', 'blocked')`,
    ),
    check(
      "servers_server_discovery_next_step",
      sql`(status = 'discovery_pending') = (discovery_next_step is not null)`,
    ),
    check("servers_server_template", sql`(template_id is null) = (template_version is null)`),
    tenantIsolationPolicy(),
  ],
);
