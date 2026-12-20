import { durationSchema } from "@fundusstack/config";
import { tlsFilesSchema } from "@fundusstack/mtls";
import { keyManagementSchema, keyRingSchema, secretProviderSchema } from "@fundusstack/secrets";
import { telemetryConfigSchema } from "@fundusstack/server";
import { z } from "zod";
import { timerDurationSchema } from "./timerDurationSchema.ts";
import { platformConfigSchema } from "./platformConfigSchema.ts";
import { databaseConfigSchema } from "./databaseConfigSchema.ts";
import { upstreamConfigSchema } from "./upstreamConfigSchema.ts";
import { auditConfigSchema } from "./auditConfigSchema.ts";

/** The Prometheus endpoint without `telemetry.prometheus`: loopback, unlike the stack's `0.0.0.0` (the chart sets that). */
const DEFAULT_PROMETHEUS = { host: "127.0.0.1", port: 9464 } as const;

/**
 * zod schema of the gateway's own section, `products.mcp-gateway` of
 * `fundus.config.yaml`. The connections to the platform,
 * PostgreSQL and Valkey have no default. Secrets (the product credential,
 * passwords in connection URLs) are references such as `${env:NAME}`,
 * never literal values. Connection URLs are checked here and again where
 * their driver parses them, so a malformed one fails with a message that
 * never repeats the URL and its password.
 */
export const gatewayConfigFieldsSchema = z.object({
  /** Minimum level of the JSON log lines. */
  logLevel: z.enum(["debug", "info", "warn", "error"]).default("info"),
  /** The platform the gateway is a product of. */
  platform: platformConfigSchema,
  /** PostgreSQL: the gateway's schema `mcp_gateway` and its two roles. */
  database: databaseConfigSchema,
  /** Valkey, shared by every replica: `Idempotency-Key` records. */
  valkey: z.object({
    /** Connection URL, `redis://[user:password@]host:port[/db]`; a reference such as `${env:NAME}` when it holds a password. */
    url: z.string().regex(/^rediss?:\/\/[^/]/u, "Must be a redis:// or rediss:// URL with a host."),
  }),
  /**
   * The outbox dispatcher: delivery of events to the
   * platform and of relationship changes to its authorisation API.
   */
  outbox: z
    .object({
      /** Messages one replica claims at once. */
      batchSize: z.int().positive().default(20),
      /** Attempts before a message is set aside as `dead`. */
      maxAttempts: z.int().positive().default(10),
      /** Pause when nothing was due. */
      poll: timerDurationSchema.prefault("1s"),
      /** Delay before the first retry, doubled with every further attempt. */
      retry: timerDurationSchema.prefault("5s"),
      /** How long a claimed message stays with its replica; above the longest single delivery. */
      lease: timerDurationSchema.prefault("1m"),
      /** How long delivered messages are kept. */
      retention: durationSchema.prefault("7d"),
    })
    .prefault({}),
  /** HTTP behaviour of the routes and the error handler. */
  http: z
    .object({
      /** Validate every handler result against the documented response schema (on in tests, off in production). */
      shouldValidateResponses: z.boolean().default(false),
      /** Renamed to `shouldValidateResponses`. */
      validateResponses: z
        .never({
          error: "gateway.http.validateResponses is renamed: set gateway.http.shouldValidateResponses.",
        })
        .optional(),
      /** Addresses of reverse proxies whose `X-Forwarded-For` is trusted for the client address. */
      trustedProxies: z.array(z.string().min(1)).default([]),
      /**
       * Mutual TLS inside the installation: the gateway serves only HTTPS
       * with this certificate and answers no request without a client
       * certificate of `authorityFile` but its health checks. The same
       * certificate is its client certificate towards `platform.internalUrl`.
       * Without it the gateway serves plain HTTP.
       */
      tls: tlsFilesSchema.optional(),
    })
    .prefault({}),
  /** Durations, written like `5s`. */
  durations: z
    .object({
      /** How long one readiness check may take before it counts as failed. */
      readinessTimeout: durationSchema.prefault("2s"),
      /** How long the response to an `Idempotency-Key` is kept and replayed. */
      idempotencyRetention: durationSchema.prefault("24h"),
      /** How long a tenant's unwrapped data key is kept in memory; a rotated or removed key takes effect after it. */
      dataKeyCache: durationSchema.prefault("1m"),
    })
    .prefault({}),
  /**
   * The way out of the platform's gateway (`service-gateway`), through
   * which every call to a URL a tenant entered leaves the installation:
   * upstream MCP servers and their authorisation servers (policy § 9.5 (6)).
   * The gateway refuses loopback, metadata, the cluster's and blocked
   * networks and presents the tenant's client certificate; this service
   * connects to no such URL itself.
   */
  wayOut: z.object({
    /**
     * Its address inside the installation, e.g. `https://gateway:3001`. An
     * `https` address is called over mutual TLS with the certificate of
     * `http.tls`.
     */
    url: z.url().refine((value) => ["https:", "http:"].includes(URL.parse(value)?.protocol ?? ""), {
      message: "Must be an https:// or http:// URL.",
    }),
  }),
  /**
   * Requests to upstream MCP servers. A server's own
   * timeout and response size limit default to `timeout` and
   * `responseSizeLimit` and are capped at the two maxima.
   */
  upstream: upstreamConfigSchema,
  /**
   * The periodic check of the tool definitions of every approved or blocked
   * server against their pinned hashes.
   */
  definitionChecks: z
    .object({
      /** Time between two checks of a server. */
      interval: timerDurationSchema.prefault("5m"),
      /** Pause of a replica's checker when no check was due. */
      poll: timerDurationSchema.prefault("10s"),
      /** How long a claimed check stays with its replica; above `upstream.discoveryTimeout`. */
      lease: timerDurationSchema.prefault("2m"),
      /** Checks one replica claims and runs side by side. */
      batchSize: z.int().positive().default(10),
    })
    .prefault({}),
  /** The MCP endpoint `/api/mcp-gateway/v1/mcp/{id}`. */
  mcp: z
    .object({
      /** Most bytes of one request body; a larger one is answered with `413`. */
      requestBodyLimit: z
        .int()
        .positive()
        .default(1024 * 1024),
      /**
       * How often a forwarded request's event stream carries a comment while
       * it waits for the upstream server; below the platform proxy's idle
       * timeout.
       */
      streamHeartbeat: timerDurationSchema.prefault("15s"),
    })
    .prefault({}),
  /** The catalog templates. */
  templates: z
    .object({
      /** JSON files with one template each, added to the shipped ones: the installation's own MCP servers. */
      files: z.array(z.string().min(1)).default([]),
    })
    .prefault({}),
  /** The secret provider of the `vault://` references of server credentials (`address`, `timeout` in ms); none without it. */
  secretProvider: secretProviderSchema.optional(),
  /** Removed: the gateway reads no vault itself. */
  secrets: z
    .never({ error: "gateway.secrets is removed: set gateway.secretProvider, or store secrets in it." })
    .optional(),
  /**
   * The audit log of calls: the erasure journal of the pseudonymisation,
   * required, since no call is forwarded without its record. The tenant keys
   * of the pseudonymisation are generated and stored encrypted with the
   * tenant's data key (`keyManagement`).
   */
  audit: auditConfigSchema,
  /**
   * The master key of the stored secrets (`@fundusstack/secrets`): a
   * key file (`type: file`, `active` and the path of each key, also a
   * mounted Kubernetes secret) or the transit engine of OpenBao or HashiCorp
   * Vault (`type: transit`). It encrypts the data key of every tenant, which
   * encrypts the tenant's stored secrets and its pseudonym keys.
   */
  keyManagement: keyManagementSchema,
  /** People's connections to target systems with OAuth. */
  connections: z
    .object({
      /**
       * Deprecated: the key ring that encrypted people's tokens and the
       * secrets of registered clients before they were encrypted with the
       * data key of their tenant (`keyManagement`). It only decrypts now:
       * every start moves what it encrypted to the data keys. Remove it once
       * a start logged no more "connections moved to data keys".
       */
      encryptionKeys: keyRingSchema.optional(),
      /** How long a person may take to authorize at the target system. */
      authorizationTtl: timerDurationSchema.prefault("10m"),
    })
    .prefault({}),
  /**
   * Traces and metrics: OTLP export, off until configured, and the
   * Prometheus endpoint `GET /metrics` on a port of its own, on loopback
   * port 9464 unless `prometheus` says otherwise; a taken port stops the start.
   */
  telemetry: telemetryConfigSchema.transform((telemetry) => ({
    ...telemetry,
    prometheus: telemetry.prometheus ?? DEFAULT_PROMETHEUS,
  })),
});
