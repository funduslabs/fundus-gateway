import type { IUpstreamClient } from "@fundusstack/mcp-gateway-upstream";
import type { IServiceCredentials } from "@fundusstack/platform-sdk";
import type { ISecretResolver } from "@fundusstack/secrets";
import type { ISecretScheme } from "./ISecretScheme.ts";
import type { IPseudonymizer } from "@fundusstack/pseudonymization";
import type {
  IHttpApplication,
  IPlatformJwtVerifier,
  IServerApplication,
  ITelemetry,
} from "@fundusstack/server";
import type { Valkey } from "iovalkey";
import type postgres from "postgres";
import type { IOutboxDispatcher } from "@fundusstack/events-server";
import type { IGatewayConfig } from "./IGatewayConfig.ts";
import type { ITemplateCatalog } from "./ITemplateCatalog.ts";
import type { IGatewayDatabase } from "./IGatewayDatabase.ts";
import type { ISecretSource } from "./ISecretSource.ts";
import type { IStoredSecrets } from "./IStoredSecrets.ts";
import type { IOAuthConnections } from "./IOAuthConnections.ts";
import type { IZedTokenStores } from "./IZedTokenStores.ts";
import type { ILifecycleOperations } from "./ILifecycleOperations.ts";
import type { IOverviewReads } from "./IOverviewReads.ts";
import type { IStartState } from "./IStartState.ts";
import type { ICallerCredentials } from "./ICallerCredentials.ts";
import type { IPlatformConnection } from "./IPlatformConnection.ts";
import type { IWayOut } from "./IWayOut.ts";

/**
 * Everything the service creates once at start and shares between
 * requests: what the HTTP layer of `@fundusstack/server` needs (logger,
 * idempotency store, server settings), what health and version report
 * (readiness checks, build) and the gateway's own dependencies. Created by
 * the Nitro plugin.
 */
export interface IApplicationContext
  extends IHttpApplication, Pick<IServerApplication, "build" | "readinessChecks"> {
  /** Request spans and metrics; flushed and stopped on shutdown. */
  readonly telemetry: ITelemetry;
  /** The `products.mcp-gateway` section of `fundus.config.yaml`. */
  readonly config: IGatewayConfig;
  /** How the gateway reaches the platform: its address, and over mutual TLS with `platform.internalUrl`. */
  readonly platform: IPlatformConnection;
  /** Verifies the platform JWT of every request to an operation that is not public. */
  readonly verifyPlatformJwt: IPlatformJwtVerifier;
  /**
   * The gateway's own service account at the platform (client credentials,
   * one JWT per tenant), for its own work: events, relationships, deletions
   * and questions about other subjects of the tenant.
   */
  readonly serviceCredentials: IServiceCredentials;
  /** The JWTs for calls to the platform for the caller of a request, by token exchange. */
  readonly callerCredentials: ICallerCredentials;
  /** The Drizzle database on the connection pool of the application role. */
  readonly database: IGatewayDatabase;
  /** The pool of audit exports' snapshots (`database.exportPoolSize`), apart from `database`. */
  readonly exportDatabase: IGatewayDatabase;
  /** The dispatcher of the outbox; its loop starts once the database is migrated. */
  readonly outboxDispatcher: IOutboxDispatcher;
  /** The modules' ZedToken stores by SpiceDB object type, for the dispatcher. */
  readonly zedTokenStores: IZedTokenStores;
  /** What the lifecycle module runs of the other modules: the purge, erasure and state steps. */
  readonly lifecycle: ILifecycleOperations;
  /** What the overview module reads of the other modules: counts, lists, names and read checks. */
  readonly overview: IOverviewReads;
  /** What the start in the background has done (migrations), for readiness. */
  readonly start: IStartState;
  /** The Valkey connection for state every replica shares (`Idempotency-Key` records). */
  readonly valkey: Valkey;
  /** The client for upstream MCP servers. */
  readonly upstream: IUpstreamClient;
  /** The way out of the platform's gateway, through which every call to a URL a tenant entered leaves. */
  readonly wayOut: IWayOut;
  /**
   * Resolves stored secrets (Vault KV, Azure Key Vault, `static`) with the
   * configured providers; a reference on a dynamic Vault mount
   * is refused, since nothing would revoke its lease.
   */
  readonly secretResolver: ISecretResolver;
  /** Server credentials: stored secrets resolved and dynamic secrets issued, for one upstream operation each. */
  readonly secrets: ISecretSource;
  /** The schemes of secret references a configured provider resolves. */
  readonly secretSchemes: readonly ISecretScheme[];
  /** The secrets the gateway stores itself, envelope encrypted. */
  readonly storedSecrets: IStoredSecrets;
  /** The OAuth clients of people's connections to target systems, one per tenant. */
  readonly oauthConnections: IOAuthConnections;
  /** The catalog templates, shipped and configured, validated at start. */
  readonly templates: ITemplateCatalog;
  /** The pseudonymisation of people in audit records and connection events. */
  readonly pseudonymizer: IPseudonymizer;
  /** The pool of the erasure journal's application role, in a database of its own. */
  readonly erasureJournalDatabase: postgres.Sql;
}
