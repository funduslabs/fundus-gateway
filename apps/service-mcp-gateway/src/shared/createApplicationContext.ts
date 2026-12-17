import { createLogger } from "@fundusstack/core";
import { slug } from "@fundusstack/mcp-gateway-contracts";
import { createServiceCredentials } from "@fundusstack/platform-sdk";
import { createCallerCredentials } from "./clients/platform/createCallerCredentials.ts";
import { createPlatformConnection } from "./clients/platform/createPlatformConnection.ts";
import { platformAccessOf } from "./clients/platform/platformAccessOf.ts";
import {
  createPlatformJwtVerifier,
  createTelemetry,
  createValkeyIdempotencyStore,
} from "@fundusstack/server";
import packageJson from "../../package.json" with { type: "json" };
import { loadGatewayConfig } from "../config/loadGatewayConfig.ts";
import { loadTemplateCatalog } from "../modules/templates/index.ts";
import { createValkeyConnection } from "./clients/valkey/createValkeyConnection.ts";
import { createDatabase } from "./database/createDatabase.ts";
import type { ApplicationContext } from "./interfaces/ApplicationContext.ts";
import type { ZedTokenStores } from "./outbox/interfaces/ZedTokenStores.ts";
import { createOutboxDispatcher } from "./outbox/createOutboxDispatcher.ts";
import { createErasureJournalDatabase } from "./pseudonyms/createErasureJournalDatabase.ts";
import { createGatewayPseudonymizer } from "./pseudonyms/createGatewayPseudonymizer.ts";
import { createMigrationReadinessCheck } from "./startup/createMigrationReadinessCheck.ts";
import { createDatabaseReadinessCheck } from "./startup/createDatabaseReadinessCheck.ts";
import { createSecretProviderReadinessChecks } from "./startup/createSecretProviderReadinessChecks.ts";
import { createUpstreamGuardReadinessCheck } from "./startup/createUpstreamGuardReadinessCheck.ts";
import { createValkeyReadinessCheck } from "./startup/createValkeyReadinessCheck.ts";
import { createGatewaySecrets } from "./secrets/createGatewaySecrets.ts";
import { createOAuthConnections } from "./secrets/createOAuthConnections.ts";
import { createStoredSecrets } from "./secrets/createStoredSecrets.ts";
import { createUpstream } from "./upstream/createUpstream.ts";
import { tenantIssuers } from "./http/tenantIssuers.ts";
import { valueOf } from "./results/valueOf.ts";
import { errorFieldsOf } from "./telemetry/errorFieldsOf.ts";

/** Name of the deployable in `/version`, logs, traces and metrics. */
const SERVICE_NAME = "service-mcp-gateway";

/**
 * Creates the application context once at start: loads the configuration
 * (failing fast when it is invalid), the logger, the telemetry, the
 * verifier of the platform JWT (JWKS of the configured platform, audience
 * `mcp-gateway`), the gateway's service account credentials for its own
 * calls to the platform and the token exchange for calls for the caller, the database pool, the Valkey connection with the shared
 * `Idempotency-Key` store, the outbox dispatcher with the modules' ZedToken
 * stores, the readiness checks of PostgreSQL (connection and migrations)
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
 */
export function createApplicationContext(zedTokenStores: ZedTokenStores): ApplicationContext {
  const config = loadGatewayConfig();
  const build = { name: SERVICE_NAME, version: packageJson.version, apiVersions: ["v1"] };
  const logger = createLogger({
    level: config.logLevel,
    service: { name: build.name, version: build.version },
  });
  const platform = createPlatformConnection(config, logger);
  const serviceCredentials = createServiceCredentials({
    ...platformAccessOf(platform),
    serviceSlug: slug,
    authentication: { clientSecret: config.platform.clientSecret },
  });
  const database = createDatabase(config);
  const exportDatabase = createDatabase(config, {
    size: config.database.exportPoolSize,
    name: "service-mcp-gateway-export",
  });
  const erasureJournalDatabase = createErasureJournalDatabase(config);
  const valkey = createValkeyConnection(config);
  valkey.on("error", (error: Error) => {
    logger.warn("valkey connection failed", errorFieldsOf(error));
  });
  const start = { databaseReady: false };
  const gatewaySecrets = createGatewaySecrets(config, logger);
  const storedSecrets = createStoredSecrets(config, { database, start });
  const upstream = createUpstream({ config, logger, build, database, valkey, erasureJournalDatabase });
  const templates = loadTemplateCatalog(config.templates.files);
  if (!templates.isOk) throw new Error(templates.error.detail, { cause: templates.error.cause });
  const context = {
    config,
    logger,
    build,
    telemetry: createTelemetry({ config: config.telemetry, build, logger }),
    server: {
      validateResponses: config.http.validateResponses,
      trustedProxies: config.http.trustedProxies,
    },
    platform,
    verifyPlatformJwt: createPlatformJwtVerifier({
      issuers: tenantIssuers,
      audience: slug,
      platformUrl: platform.jwksUrl,
      ...(platform.fetchJson === undefined ? {} : { fetchJson: platform.fetchJson }),
    }),
    serviceCredentials,
    callerCredentials: createCallerCredentials(serviceCredentials, config.platform.callerTokenCacheSize),
    database,
    exportDatabase,
    valkey,
    idempotencyStore: valueOf(createValkeyIdempotencyStore({ valkey, service: slug })),
    ...upstream,
    ...gatewaySecrets,
    storedSecrets,
    oauthConnections: createOAuthConnections({
      config,
      database,
      valkey,
      erasureJournalDatabase,
      storedSecrets,
      ...gatewaySecrets,
    }),
    templates: templates.value,
    erasureJournalDatabase,
    pseudonymizer: createGatewayPseudonymizer({
      config,
      journalDatabase: erasureJournalDatabase,
      dataKeys: storedSecrets.dataKeys,
    }),
    zedTokenStores,
    start,
    readinessChecks: [
      createDatabaseReadinessCheck({ database, config }),
      createMigrationReadinessCheck({ start }),
      createValkeyReadinessCheck({ valkey, config }),
      createUpstreamGuardReadinessCheck({ upstreamGuard: upstream.upstreamGuard, config }),
      ...createSecretProviderReadinessChecks({ config }),
    ],
  };
  return { ...context, outboxDispatcher: createOutboxDispatcher(context) };
}
