import type { RequestError } from "@fundusstack/server";
import { createLogger, type IError, type IResult, ok } from "@fundusstack/core";
import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { createServiceCredentials } from "@fundusstack/platform-sdk";
import { createCallerCredentials } from "./createCallerCredentials.ts";
import { createPlatformConnection } from "./createPlatformConnection.ts";
import { platformAccessOf } from "./platformAccessOf.ts";
import {
  createPlatformJwtVerifier,
  createTelemetry,
  createValkeyIdempotencyStore,
} from "@fundusstack/server";
import packageJson from "../../package.json" with { type: "json" };
import { loadGatewayConfig } from "../config/loadGatewayConfig.ts";
import { loadTemplateCatalog } from "./loadTemplateCatalog.ts";
import { createValkeyConnection } from "./createValkeyConnection.ts";
import { createDatabase } from "../repositories/createDatabase.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import type { ICreateApplicationContextArgs } from "../interfaces/ICreateApplicationContextArgs.ts";
import { createOutboxDispatcher } from "./createOutboxDispatcher.ts";
import { createErasureJournalDatabase } from "../repositories/createErasureJournalDatabase.ts";
import { createGatewayPseudonymizer } from "./createGatewayPseudonymizer.ts";
import { createMigrationReadinessCheck } from "./createMigrationReadinessCheck.ts";
import { createDatabaseReadinessCheck } from "./createDatabaseReadinessCheck.ts";
import { createSecretProviderReadinessChecks } from "./createSecretProviderReadinessChecks.ts";
import { createValkeyReadinessCheck } from "./createValkeyReadinessCheck.ts";
import { createGatewaySecrets } from "./createGatewaySecrets.ts";
import { createOAuthConnections } from "./createOAuthConnections.ts";
import { createStoredSecrets } from "./createStoredSecrets.ts";
import { createUpstream } from "./createUpstream.ts";
import { createWayOut } from "./createWayOut.ts";
import { tenantIssuers } from "./tenantIssuers.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";

/** Name of the deployable in `/api/mcp-gateway/v1/version`, logs, traces and metrics. */
const SERVICE_NAME = "service-mcp-gateway";

/**
 * Creates the application context once at start: loads the configuration
 * (failing fast when it is invalid), the logger, the telemetry, the
 * verifier of the platform JWT (JWKS of the configured platform, audience
 * `mcp-gateway`), the gateway's service account credentials for its own
 * calls to the platform and the token exchange for calls for the caller, the database pool, the Valkey connection with the shared
 * `Idempotency-Key` store, the outbox dispatcher with the modules' ZedToken
 * stores, the modules' lifecycle steps and overview reads, the readiness checks of PostgreSQL (connection and migrations)
 * and Valkey and of the address guard's first resolution of the protected
 * hosts, and the client for upstream MCP servers with its address
 * guard, the secret providers of server credentials (Vault, Azure Key
 * Vault, `static`) with their readiness checks, the stored secrets with the
 * key management of `keyManagement` (failing when a key file is missing or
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
): IResult<IApplicationContext, IError | RequestError> {
  const loaded = loadGatewayConfig();
  if (!loaded.isOk) return loaded;
  const config = loaded.value;
  const build = { name: SERVICE_NAME, version: packageJson.version, apiVersions: ["v1"] };
  const logger = createLogger({
    level: config.logLevel,
    service: { name: build.name, version: build.version },
  });
  const platform = createPlatformConnection(config, logger);
  if (!platform.isOk) return platform;
  const serviceCredentials = createServiceCredentials({
    ...platformAccessOf(platform.value),
    serviceSlug: SLUG,
    authentication: { clientSecret: config.platform.clientSecret },
  });
  const wayOut = createWayOut({ config, serviceCredentials, logger });
  if (!wayOut.isOk) return wayOut;
  const database = createDatabase(config);
  if (!database.isOk) return database;
  const exportDatabase = createDatabase(config, {
    size: config.database.exportPoolSize,
    name: "service-mcp-gateway-export",
  });
  if (!exportDatabase.isOk) return exportDatabase;
  const erasureJournalDatabase = createErasureJournalDatabase(config);
  if (!erasureJournalDatabase.isOk) return erasureJournalDatabase;
  const valkey = createValkeyConnection(config);
  if (!valkey.isOk) return valkey;
  valkey.value.on("error", (error: Error) => {
    logger.warn("valkey connection failed", errorFieldsOf(error));
  });
  const start = { isDatabaseReady: false };
  const gatewaySecrets = createGatewaySecrets(config, logger);
  if (!gatewaySecrets.isOk) return gatewaySecrets;
  const storedSecrets = createStoredSecrets(config, { database: database.value, start });
  if (!storedSecrets.isOk) return storedSecrets;
  const idempotencyStore = createValkeyIdempotencyStore({ valkey: valkey.value, service: SLUG });
  if (!idempotencyStore.isOk) return idempotencyStore;
  const templates = loadTemplateCatalog(config.templates.files);
  if (!templates.isOk) return templates;
  const connections = {
    config,
    logger,
    build,
    database: database.value,
    valkey: valkey.value,
    erasureJournalDatabase: erasureJournalDatabase.value,
  };
  const upstream = createUpstream({ config, build, wayOut: wayOut.value });
  if (!upstream.isOk) return upstream;
  const pseudonymizer = createGatewayPseudonymizer({
    config,
    journalDatabase: erasureJournalDatabase.value,
    dataKeys: storedSecrets.value.dataKeys,
  });
  if (!pseudonymizer.isOk) return pseudonymizer;
  const context = {
    ...connections,
    telemetry: createTelemetry({ config: config.telemetry, build, logger }),
    server: {
      validateResponses: config.http.shouldValidateResponses,
      trustedProxies: config.http.trustedProxies,
    },
    platform: platform.value,
    verifyPlatformJwt: createPlatformJwtVerifier({
      issuers: tenantIssuers,
      audience: SLUG,
      platformUrl: platform.value.jwksUrl,
      ...(platform.value.fetchJson === undefined ? {} : { fetchJson: platform.value.fetchJson }),
    }),
    serviceCredentials,
    callerCredentials: createCallerCredentials(serviceCredentials, config.platform.callerTokenCacheSize),
    exportDatabase: exportDatabase.value,
    idempotencyStore: idempotencyStore.value,
    ...upstream.value,
    ...gatewaySecrets.value,
    storedSecrets: storedSecrets.value,
    wayOut: wayOut.value,
    oauthConnections: createOAuthConnections({
      config,
      logger,
      wayOut: wayOut.value,
      storedSecrets: storedSecrets.value,
      ...gatewaySecrets.value,
    }),
    templates: templates.value,
    pseudonymizer: pseudonymizer.value,
    zedTokenStores: input.zedTokenStores,
    lifecycle: input.lifecycle,
    overview: input.overview,
    start,
    readinessChecks: [
      createDatabaseReadinessCheck({ database: database.value, config }),
      createMigrationReadinessCheck({ start }),
      createValkeyReadinessCheck({ valkey: valkey.value, config }),
      ...createSecretProviderReadinessChecks({ config }),
    ],
  };
  const outboxDispatcher = createOutboxDispatcher(context);
  if (!outboxDispatcher.isOk) return outboxDispatcher;
  return ok({ ...context, outboxDispatcher: outboxDispatcher.value });
}
