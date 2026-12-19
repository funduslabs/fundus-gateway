import type { UpstreamClient } from "@fundusstack/mcp-gateway-upstream";
import type { ServiceCredentials } from "@fundusstack/platform-sdk";
import type { SecretResolver, SecretScheme } from "@fundusstack/secrets";
import type { Pseudonymizer } from "@fundusstack/pseudonymization";
import type { HttpApplication, PlatformJwtVerifier, ServerApplication, Telemetry } from "@fundusstack/server";
import type { Valkey } from "iovalkey";
import type postgres from "postgres";
import type { OutboxDispatcher } from "@fundusstack/events-server";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import type { TemplateCatalog } from "../../modules/templates/interfaces/TemplateCatalog.ts";
import type { GatewayDatabase } from "../database/interfaces/GatewayDatabase.ts";
import type { SecretSource } from "../secrets/interfaces/SecretSource.ts";
import type { StoredSecrets } from "../secrets/interfaces/StoredSecrets.ts";
import type { OAuthConnections } from "../secrets/interfaces/OAuthConnections.ts";
import type { ZedTokenStores } from "../outbox/interfaces/ZedTokenStores.ts";
import type { StartState } from "../startup/interfaces/StartState.ts";
import type { CallerCredentials } from "../clients/platform/interfaces/CallerCredentials.ts";
import type { PlatformConnection } from "../clients/platform/interfaces/PlatformConnection.ts";
import type { WayOut } from "../clients/wayOut/interfaces/WayOut.ts";

/**
 * Everything the service creates once at start and shares between
 * requests: what the HTTP layer of `@fundusstack/server` needs (logger,
 * idempotency store, server settings), what health and version report
 * (readiness checks, build) and the gateway's own dependencies. Created by
 * the Nitro plugin.
 */
export interface ApplicationContext
  extends HttpApplication, Pick<ServerApplication, "build" | "readinessChecks"> {
  /** Request spans and metrics; flushed and stopped on shutdown. */
  readonly telemetry: Telemetry;
  /** The `products.mcp-gateway` section of `fundus.config.yaml`. */
  readonly config: GatewayConfig;
  /** How the gateway reaches the platform: its address, and over mutual TLS with `platform.internalUrl`. */
  readonly platform: PlatformConnection;
  /** Verifies the platform JWT of every request to an operation that is not public. */
  readonly verifyPlatformJwt: PlatformJwtVerifier;
  /**
   * The gateway's own service account at the platform (client credentials,
   * one JWT per tenant), for its own work: events, relationships, deletions
   * and questions about other subjects of the tenant.
   */
  readonly serviceCredentials: ServiceCredentials;
  /** The JWTs for calls to the platform for the caller of a request, by token exchange. */
  readonly callerCredentials: CallerCredentials;
  /** The Drizzle database on the connection pool of the application role. */
  readonly database: GatewayDatabase;
  /** The pool of audit exports' snapshots (`database.exportPoolSize`), apart from `database`. */
  readonly exportDatabase: GatewayDatabase;
  /** The dispatcher of the outbox; its loop starts once the database is migrated. */
  readonly outboxDispatcher: OutboxDispatcher;
  /** The modules' ZedToken stores by SpiceDB object type, for the dispatcher. */
  readonly zedTokenStores: ZedTokenStores;
  /** What the start in the background has done (migrations), for readiness. */
  readonly start: StartState;
  /** The Valkey connection for state every replica shares (`Idempotency-Key` records). */
  readonly valkey: Valkey;
  /** The client for upstream MCP servers. */
  readonly upstream: UpstreamClient;
  /** The way out of the platform's gateway, through which every call to a URL a tenant entered leaves. */
  readonly wayOut: WayOut;
  /**
   * Resolves stored secrets (Vault KV, Azure Key Vault, `static`) with the
   * configured providers; a reference on a dynamic Vault mount
   * is refused, since nothing would revoke its lease.
   */
  readonly secretResolver: SecretResolver;
  /** Server credentials: stored secrets resolved and dynamic secrets issued, for one upstream operation each. */
  readonly secrets: SecretSource;
  /** The schemes of secret references a configured provider resolves. */
  readonly secretSchemes: readonly SecretScheme[];
  /** The secrets the gateway stores itself, envelope encrypted. */
  readonly storedSecrets: StoredSecrets;
  /** The OAuth clients of people's connections to target systems, one per tenant. */
  readonly oauthConnections: OAuthConnections;
  /** The catalog templates, shipped and configured, validated at start. */
  readonly templates: TemplateCatalog;
  /** The pseudonymisation of people in audit records and connection events. */
  readonly pseudonymizer: Pseudonymizer;
  /** The pool of the erasure journal's application role, in a database of its own. */
  readonly erasureJournalDatabase: postgres.Sql;
}
