import { type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { createPlatformJwtVerifier, createTelemetry, type IRequestError } from "@fundusstack/server-sdk/http";
import { createCallerCredentials } from "./createCallerCredentials.ts";
import { createContextFoundation } from "./createContextFoundation.ts";
import { createContextStores } from "./createContextStores.ts";
import { createDatabases } from "./createDatabases.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { ICreateApplicationContextArgs } from "../interfaces/ICreateApplicationContextArgs.ts";
import { createOutboxDispatcher } from "./createOutboxDispatcher.ts";
import { createGatewayPseudonymizer } from "./createGatewayPseudonymizer.ts";
import { createMigrationReadinessCheck } from "./createMigrationReadinessCheck.ts";
import { createDatabaseReadinessCheck } from "./createDatabaseReadinessCheck.ts";
import { createKeyManagementReadinessChecks } from "./createKeyManagementReadinessChecks.ts";
import { createValkeyReadinessCheck } from "./createValkeyReadinessCheck.ts";
import { measureConnectionTimeouts } from "./measureConnectionTimeouts.ts";
import { createOAuthConnections } from "./createOAuthConnections.ts";
import { createUpstream } from "./createUpstream.ts";
import { tenantIssuers } from "./tenantIssuers.ts";

/**
 * The telemetry, the server's settings, the platform, the verifier of the
 * platform JWT (JWKS of the configured platform, audience `mcp-gateway`)
 * and the credentials of the gateway and for calls for the caller.
 *
 * @param foundation - The configuration, the build, the logger, the platform and the service credentials.
 * @returns The parts.
 */
function platformPartsOf(
  foundation: Pick<IApplicationContext, "config" | "build" | "logger" | "platform" | "serviceCredentials">,
): Pick<
  IApplicationContext,
  "telemetry" | "server" | "platform" | "verifyPlatformJwt" | "serviceCredentials" | "callerCredentials"
> {
  const { config, platform, serviceCredentials } = foundation;
  return {
    telemetry: createTelemetry({
      config: config.telemetry,
      build: foundation.build,
      logger: foundation.logger,
    }),
    server: {
      shouldValidateResponses: config.http.shouldValidateResponses,
      trustedProxies: config.http.trustedProxies,
    },
    platform,
    verifyPlatformJwt: createPlatformJwtVerifier({
      issuers: tenantIssuers,
      audience: SLUG,
      platformUrl: platform.jwksUrl,
      ...(platform.fetchJson === undefined ? {} : { fetchJson: platform.fetchJson }),
    }),
    serviceCredentials,
    callerCredentials: createCallerCredentials(serviceCredentials, config.platform.callerTokenCacheSize),
  };
}

/**
 * The client for upstream MCP servers with its address guard, and the
 * pseudonymisation with the pool of its erasure journal (failing when a key is misconfigured).
 *
 * @param parts - The configuration, the build, the way out, the journal's pool and the data keys.
 * @returns The parts, or the error of the first that cannot be created.
 */
function servicesOf(
  parts: Pick<IApplicationContext, "config" | "build" | "wayOut" | "erasureJournalDatabase" | "tenantKeys">,
): IResult<Pick<IApplicationContext, "upstream" | "pseudonymizer">, IError | IRequestError> {
  const { config } = parts;
  const upstream = createUpstream({ config, build: parts.build, wayOut: parts.wayOut });
  if (!upstream.isOk) return upstream;
  const pseudonymizer = createGatewayPseudonymizer({
    config,
    journalDatabase: parts.erasureJournalDatabase,
    dataKeys: parts.tenantKeys.dataKeys,
  });
  if (!pseudonymizer.isOk) return pseudonymizer;
  return ok({ ...upstream.value, pseudonymizer: pseudonymizer.value });
}

/**
 * The readiness checks of PostgreSQL (connection and migrations), Valkey and the transit server of `keyManagement`.
 *
 * @param input - The configuration, the database pool, the start state and the Valkey connection.
 * @returns The checks.
 */
function readinessChecksOf(
  input: Pick<IApplicationContext, "config" | "database" | "start" | "valkey">,
): IApplicationContext["readinessChecks"] {
  const { config } = input;
  return [
    createDatabaseReadinessCheck({ database: input.database, config }),
    createMigrationReadinessCheck({ start: input.start }),
    createValkeyReadinessCheck({ valkey: input.valkey, config }),
    ...createKeyManagementReadinessChecks({ config }),
  ];
}

/**
 * Creates the application context once at start: loads the configuration
 * (failing fast when it is invalid), the logger, the telemetry, the
 * verifier of the platform JWT (JWKS of the configured platform, audience
 * `mcp-gateway`), the gateway's service account credentials for its own
 * calls to the platform and the token exchange for calls for the caller, the database pools, the Valkey connection with the shared
 * `Idempotency-Key` store, the outbox dispatcher with the modules' ZedToken
 * stores, the modules' lifecycle steps and overview reads, the readiness checks of PostgreSQL (connection and migrations)
 * and Valkey and of the address guard's first resolution of the protected
 * hosts, and the client for upstream MCP servers with its address
 * guard, the client and the bindings of the platform secrets of server
 * credentials, the data keys with the
 * key management of `keyManagement` and its readiness check (failing when a key file is missing or
 * bad), the OAuth client of
 * people's connections, the catalog templates (failing when one is
 * invalid), and the pseudonymisation with the pool of its erasure journal
 * (failing when a key is misconfigured). Nothing connects yet: the pool on its first query, Valkey in the
 * background; the guard starts resolving the gateway's own hosts.
 *
 * @param input - The modules' ZedToken stores, lifecycle steps and overview reads, from the Nitro plugin.
 * @returns The context, or the first error of the configuration or of a part that could not be created.
 */
export function createApplicationContext(
  input: ICreateApplicationContextArgs,
): IResult<IApplicationContext, IError | IRequestError> {
  const founded = createContextFoundation();
  if (!founded.isOk) return founded;
  const foundation = founded.value;
  const databases = createDatabases(foundation.config);
  if (!databases.isOk) return databases;
  const stores = createContextStores(foundation, databases.value);
  if (!stores.isOk) return stores;
  const parts = { ...foundation, ...databases.value, ...stores.value };
  const services = servicesOf(parts);
  if (!services.isOk) return services;
  const context = {
    ...parts,
    ...platformPartsOf(foundation),
    ...services.value,
    oauthConnections: createOAuthConnections(parts),
    zedTokenStores: input.zedTokenStores,
    lifecycle: input.lifecycle,
    overview: input.overview,
    readinessChecks: readinessChecksOf(parts),
  };
  measureConnectionTimeouts(context.telemetry, context);
  const outboxDispatcher = createOutboxDispatcher(context);
  if (!outboxDispatcher.isOk) return outboxDispatcher;
  return ok({ ...context, outboxDispatcher: outboxDispatcher.value });
}
