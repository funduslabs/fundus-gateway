import type { IUpstreamClient } from "@fundusstack/mcp-gateway-upstream";
import type { ISecretBinder, ISecretClient, IServiceCredentials } from "@fundusstack/platform-sdk";
import type { IPseudonymizer } from "@fundusstack/server-sdk/pseudonymization";
import type {
  IHttpApplication,
  IPlatformJwtVerifier,
  IServerApplication,
  ITelemetry,
} from "@fundusstack/server-sdk/http";
import type { Valkey } from "iovalkey";
import type postgres from "postgres";
import type { IOutboxDispatcher } from "@fundusstack/server-sdk/events";
import type { IGatewayConfig } from "./IGatewayConfig.ts";
import type { ITemplateCatalog } from "./ITemplateCatalog.ts";
import type { IGatewayDatabase } from "./IGatewayDatabase.ts";
import type { ITenantKeys } from "./ITenantKeys.ts";
import type { IOAuthConnections } from "./IOAuthConnections.ts";
import type { IZedTokenStores } from "./IZedTokenStores.ts";
import type { ILifecycleOperations } from "./ILifecycleOperations.ts";
import type { IOverviewReads } from "./IOverviewReads.ts";
import type { IStartState } from "./IStartState.ts";
import type { ICallerCredentials } from "./ICallerCredentials.ts";
import type { IPlatformConnection } from "./IPlatformConnection.ts";
import type { IWayOut } from "./IWayOut.ts";
import type { ISecretEventRelay } from "./ISecretEventRelay.ts";

/**
 * Everything the service creates once at start and shares between
 * requests: what the HTTP layer of `@fundusstack/server-sdk/http` needs (logger,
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
  /** The pool of the data keys, apart from `database`: requests read them inside their transaction of `database`. */
  readonly dataKeyDatabase: IGatewayDatabase;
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
  /** The Valkey connection for state every replica shares (`Idempotency-Key` records, secret events). */
  readonly valkey: Valkey;
  /** The client for upstream MCP servers. */
  readonly upstream: IUpstreamClient;
  /** The way out of the platform's gateway, through which every call to a URL a tenant entered leaves. */
  readonly wayOut: IWayOut;
  /** Resolves the platform secrets bound to the gateway (`secret://…`) and keeps them in the memory of this process. */
  readonly secretResolver: ISecretClient;
  /** Binds the platform secrets of a server to it, for the person who saves it, and ends what it no longer needs. */
  readonly secretBinder: ISecretBinder;
  /** Passes the platform's events about secrets to every replica. */
  readonly secretEvents: ISecretEventRelay;
  /** The data keys of the tenants, which encrypt what the gateway keeps itself, such as tokens of people's connections. */
  readonly tenantKeys: ITenantKeys;
  /** The OAuth clients of people's connections to target systems, one per tenant. */
  readonly oauthConnections: IOAuthConnections;
  /** The catalog templates, shipped and configured, validated at start. */
  readonly templates: ITemplateCatalog;
  /** The pseudonymisation of people in audit records and connection events. */
  readonly pseudonymizer: IPseudonymizer;
  /** The pool of the erasure journal's application role, in a database of its own. */
  readonly erasureJournalDatabase: postgres.Sql;
}
