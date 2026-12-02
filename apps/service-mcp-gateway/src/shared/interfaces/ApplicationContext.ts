import type { UpstreamClient } from "@funduslabs/mcp-gateway-upstream";
import type { ProductCredentials } from "@funduslabs/platform-sdk";
import type {
  HttpApplication,
  PlatformJwtVerifier,
  ProtectedAddressGuard,
  ServerApplication,
  Telemetry,
} from "@funduslabs/server";
import type { Valkey } from "iovalkey";
import type { Sql } from "postgres";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";

/**
 * Everything the service creates once at start and shares between
 * requests: what the HTTP layer of `@funduslabs/server` needs (logger,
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
  /** Verifies the platform JWT of every request to an operation that is not public. */
  readonly verifyPlatformJwt: PlatformJwtVerifier;
  /** The gateway's credentials at the platform, for work outside a request (events, relationships). */
  readonly platformCredentials: ProductCredentials;
  /** The connection pool of the application role. */
  readonly database: Sql;
  /** The Valkey connection for state every replica shares (`Idempotency-Key` records). */
  readonly valkey: Valkey;
  /** The client for upstream MCP servers (ADR 0002 §6, §7). */
  readonly upstream: UpstreamClient;
  /** The address guard of upstream connections, with the gateway's own infrastructure resolved. */
  readonly upstreamGuard: ProtectedAddressGuard;
}
