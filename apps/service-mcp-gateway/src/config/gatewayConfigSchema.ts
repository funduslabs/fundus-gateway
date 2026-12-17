import { isIP } from "node:net";
import { durationSchema } from "@fundusstack/config";
import { tlsFilesSchema } from "@fundusstack/mtls";
import {
  keyManagementSchema,
  keyRingSchema,
  parseSecretReference,
  type SecretScheme,
} from "@fundusstack/secrets";
import { azureKeyVaultConfigSchema } from "@fundusstack/secrets-azure-key-vault";
import { vaultConfigSchema } from "@fundusstack/secrets-vault";
import { telemetryConfigSchema } from "@fundusstack/server";
import { z } from "zod";
import { normalizedReferenceOf } from "../shared/secrets/normalizedReferenceOf.ts";

/** The Prometheus endpoint without `telemetry.prometheus`: loopback, as the stack's own defaults. */
const DEFAULT_PROMETHEUS = { host: "127.0.0.1", port: 9464 } as const;

/** A duration a Node.js timer can hold: at least 1 ms and at most about 24.8 days. */
const timerDurationSchema = durationSchema.pipe(
  z
    .number()
    .int()
    .min(1, "Must be at least 1ms.")
    .max(2 ** 31 - 1, "Must be at most 24d."),
);

/**
 * zod schema of the gateway's own section, `products.mcp-gateway` of
 * `fundus.config.yaml`. The connections to the platform,
 * PostgreSQL and Valkey have no default. Secrets (the product credential,
 * passwords in connection URLs) are references such as `${env:NAME}`,
 * never literal values. Connection URLs are checked here and again where
 * their driver parses them, so a malformed one fails with a message that
 * never repeats the URL and its password.
 */
const gatewayConfigFieldsSchema = z.object({
  /** Minimum level of the JSON log lines. */
  logLevel: z.enum(["debug", "info", "warn", "error"]).default("info"),
  /** The platform the gateway is a product of. */
  platform: z.object({
    /** Whether several tenants share the installation (`multi`): static secrets and shared vaults then name their tenants. */
    tenancy: z.enum(["single", "multi"]).default("single"),
    /** The tenant's public address (or the base domain's, whose subdomains are tenants); the SDK's `platformUrl`. */
    baseUrl: z.url(),
    /**
     * Where the gateway reaches the platform's JWKS and API, when not at
     * `baseUrl`. The platform serves its JWKS only on its base and tenant
     * hosts, so this address must reach it under the name of `baseUrl`
     * (e.g. split-horizon DNS inside the cluster).
     */
    url: z.url().optional(),
    /**
     * The platform's address inside the installation,
     * `https://<platform.internalAddress>` (e.g. `https://platform:3000`).
     * With it every call of the gateway to the platform (its API, token
     * endpoint, JWKS, event intake and authorisation API) goes there over
     * mutual TLS, with the certificate of `http.tls` as client certificate,
     * and the platform takes the tenant from the JWT. Needs `http.tls`.
     */
    internalUrl: z
      .url()
      .refine((value) => new URL(value).protocol === "https:", "Must be an https:// URL.")
      .optional(),
    /** Secret of the gateway's client credentials grant, a reference such as `${env:NAME}`. */
    clientSecret: z.string().min(1),
    /**
     * Signing secret of the platform's deliveries to `/api/mcp-gateway/v1/webhooks/platform`
     * (`whsec_<base64>`, the secret of the platform's `internalSubscribers` entry), a
     * reference such as `${env:NAME}`. Without it every delivery is refused
     * and no platform event (`platform.user.*`, `platform.tenant.purge_due`,
     * `platform.product.purge_due`) is handled.
     */
    webhookSecret: z
      .string()
      .regex(/^whsec_[A-Za-z0-9+/]{32,}={0,2}$/u, "Must be a Standard Webhooks secret, whsec_<base64>.")
      .optional(),
  }),
  /** PostgreSQL: the gateway's schema `mcp_gateway` and its two roles. */
  database: z.object({
    /** Connection URL of the application role: no owner of the tables, no `BYPASSRLS`. */
    url: z.string().regex(/^postgres(?:ql)?:\/\/./u, "Must be a postgres:// URL."),
    /**
     * Connection URL of the migration role, which may create the schema in
     * the database, owns its tables and migrates them at start; used for
     * nothing else.
     */
    ownerUrl: z.string().regex(/^postgres(?:ql)?:\/\/./u, "Must be a postgres:// URL."),
    /** Maximum number of connections of the application role. */
    poolSize: z.number().int().positive().default(10),
    /**
     * Connections for audit exports, apart from `poolSize`: each running
     * export holds one for its snapshot while the client downloads, so
     * exports neither wait on nor starve the pool of calls; further exports
     * wait for a free one.
     */
    exportPoolSize: z.number().int().positive().default(2),
  }),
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
      validateResponses: z.boolean().default(false),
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
   * Requests to upstream MCP servers. A server's own
   * timeout and response size limit default to `timeout` and
   * `responseSizeLimit` and are capped at the two maxima.
   */
  upstream: z
    .object({
      /** Allows `http` upstream URLs; only `https` otherwise. */
      allowHttp: z.boolean().default(false),
      /**
       * Allows upstream servers on loopback, for development and tests where
       * everything runs on one host; the gateway's own infrastructure on
       * loopback is then reachable as well. Never in production.
       */
      allowLoopback: z.boolean().default(false),
      /** Timeout of one upstream request, until its answer is complete. */
      timeout: timerDurationSchema.prefault("60s"),
      /** The longest timeout a server may be given. */
      maxTimeout: timerDurationSchema.prefault("60s"),
      /**
       * Deadline of the upstream part of a tool discovery (every page of
       * `tools/list`) when a server is registered or its URL changes. Keep it
       * a few seconds below the platform proxy's timeout, which also covers
       * the permission checks, the write and the relationship writes.
       */
      discoveryTimeout: timerDurationSchema.prefault("25s"),
      /** Most bytes of one upstream answer, received and decoded. */
      responseSizeLimit: z
        .int()
        .positive()
        .default(10 * 1024 * 1024),
      /** The largest response size limit a server may be given. */
      maxResponseSizeLimit: z
        .int()
        .positive()
        .default(10 * 1024 * 1024),
      /**
       * Further hosts of the installation upstream requests must never reach
       * (for example SpiceDB), next to the database, Valkey and the platform,
       * which are always protected.
       */
      protectedHosts: z.array(z.string().min(1)).default([]),
      /** How often the protected hosts are resolved again. */
      addressRefresh: timerDurationSchema.prefault("1m"),
      /**
       * Network-specific NAT64 prefixes of the installation as `/96`
       * networks; an address in one is checked as the IPv4 address it
       * carries, like the well-known prefix `64:ff9b::/96`.
       */
      nat64Prefixes: z
        .array(
          z
            .string()
            .refine(
              (prefix) => prefix.endsWith("/96") && isIP(prefix.slice(0, -3)) === 6,
              "Must be an IPv6 /96 prefix.",
            ),
        )
        .default([]),
    })
    .prefault({})
    .refine((upstream) => upstream.timeout <= upstream.maxTimeout, {
      path: ["timeout"],
      message: "Must not exceed maxTimeout.",
    })
    .refine((upstream) => upstream.responseSizeLimit <= upstream.maxResponseSizeLimit, {
      path: ["responseSizeLimit"],
      message: "Must not exceed maxResponseSizeLimit.",
    }),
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
  /**
   * The providers that resolve the secret references of server credentials: HashiCorp Vault for `vault://`, Azure Key Vault
   * for `azkv://`, and `static` entries for a scheme neither serves.
   */
  secrets: z
    .object({
      /**
       * HashiCorp Vault (`@fundusstack/secrets-vault`): address, login
       * (`token`, `approle`, `kubernetes`, credentials by reference), the
       * tenants it serves and the mounts it may read, `kv` for secret
       * references and `dynamic` for dynamic secrets.
       */
      vault: vaultConfigSchema.optional(),
      /**
       * Azure Key Vault (`@fundusstack/secrets-azure-key-vault`): the cloud,
       * the Entra login (credentials by reference) and the vaults it may
       * read with their tenants.
       */
      azureKeyVault: azureKeyVaultConfigSchema.optional(),
      /**
       * Secret references answered from this file, for development, tests
       * and installations without a vault: each maps a reference
       * (`vault://…`, `azkv://…`) of a scheme no provider above serves to
       * its value, itself a reference such as `${env:NAME}`. `tenantIds`
       * limits an entry to those tenants and is required with
       * `platform.tenancy: multi`; another tenant's reference resolves to
       * nothing.
       */
      static: z
        .array(
          z.strictObject({
            reference: z
              .string()
              .refine(
                (reference) => parseSecretReference(reference) !== undefined,
                "Must be a secret reference: vault://<mount>/<path>#<field> or azkv://<vault>/<secret>.",
              ),
            value: z.string().min(1),
            tenantIds: z.array(z.string().min(1)).min(1).optional(),
          }),
        )
        .default([])
        .refine(
          (entries) =>
            new Set(entries.map((entry) => normalizedReferenceOf(entry.reference))).size === entries.length,
          "Must name each reference once.",
        ),
    })
    .prefault({}),
  /**
   * The audit log of calls: the erasure journal of the pseudonymisation,
   * required, since no call is forwarded without its record. The tenant keys
   * of the pseudonymisation are generated and stored encrypted with the
   * tenant's data key (`keyManagement`).
   */
  audit: z.object({
    /**
     * The erasure journal of the pseudonymisation: a PostgreSQL database of its own, outside the backups of
     * `database`, with its own two roles like `database`. The gateway
     * creates the schema `mcp_gateway_journal` in it at start.
     */
    erasureJournal: z.object({
      /** Connection URL of the journal's application role: no owner of its table, no `BYPASSRLS`. */
      url: z.string().regex(/^postgres(?:ql)?:\/\/./u, "Must be a postgres:// URL."),
      /** Connection URL of the journal's migration role, which creates the schema and owns the table. */
      ownerUrl: z.string().regex(/^postgres(?:ql)?:\/\/./u, "Must be a postgres:// URL."),
    }),
    /**
     * The sweeper of the audit log: a record still `in_flight` longer than
     * `upstream.maxTimeout` plus `grace` lost its final write (a crash, a
     * failed commit); it is finalised as `unknown`.
     */
    sweeper: z
      .object({
        /** Pause of a replica's sweeper when nothing was stale. */
        poll: timerDurationSchema.prefault("30s"),
        /** How long after the longest possible upstream request a record counts as stale. */
        grace: timerDurationSchema.prefault("2m"),
        /** Records one replica finalises per round. */
        batchSize: z.int().positive().default(50),
      })
      .prefault({}),
    /** The four-eyes re-identification of a pseudonym. */
    reidentification: z
      .object({
        /** How long after its approval the requester can reveal the identity, once: 1 to 168 hours. */
        revealWindowHours: z.int().min(1).max(168).default(24),
        /** Pause of a replica's sweeper, which closes requests and approvals past their deadline. */
        sweepInterval: timerDurationSchema.prefault("1m"),
        /**
         * When the database was last restored from a backup, set by the
         * operator before the gateway serves again: every
         * re-identification requested before it is closed as `restored`,
         * and no approval given before it is revealed. Leave it set.
         */
        restoredAt: z.iso
          .datetime({ offset: true })
          .transform((value) => new Date(value))
          .optional(),
      })
      .prefault({}),
  }),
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
      /**
       * The host names of the authorization servers the gateway may call
       * (discovery, registration, tokens, revocation), e.g.
       * `auth.atlassian.com`. Unset: any host that is not internal. An
       * allowlist (or an egress proxy) is what stops a host name that
       * resolves to an internal address only after the check.
       */
      allowedHosts: z.array(z.string().min(1).toLowerCase()).min(1).optional(),
    })
    .prefault({}),
  /**
   * Traces and metrics: OTLP export, off until configured, and the
   * Prometheus endpoint `GET /metrics` on a port of its own, on loopback
   * port 9464 unless `prometheus` says otherwise.
   */
  telemetry: telemetryConfigSchema.transform((telemetry) => ({
    ...telemetry,
    prometheus: telemetry.prometheus ?? DEFAULT_PROMETHEUS,
  })),
});

/** The `{tenantId}` placeholder of a Vault path prefix or an Azure Key Vault secret prefix. */
const TENANT_PLACEHOLDER = "{tenantId}";

/** Whether several tenants use a vault: every tenant (`*`) or more than one named. */
function sharesProvider(tenants: "*" | readonly string[]): boolean {
  return tenants === "*" || tenants.length > 1;
}

/**
 * zod schema of the gateway's own section with the rules across its parts:
 * a scheme is resolved by one provider, so a `static` entry never shadows
 * a secret in Vault or Azure Key Vault; with several tenants, every static
 * secret names its tenants, and a vault several tenants use (`*` or more
 * than one named) keeps each tenant to its own paths or secret names with
 * `{tenantId}`, so one tenant's secret is never handed to another.
 */
export const gatewayConfigSchema = gatewayConfigFieldsSchema.superRefine((config, context) => {
  const { secrets } = config;
  const served = new Map<SecretScheme, string>([
    ...(secrets.vault === undefined ? [] : [["vault", "secrets.vault"] as const]),
    ...(secrets.azureKeyVault === undefined ? [] : [["azkv", "secrets.azureKeyVault"] as const]),
  ]);
  secrets.static.forEach((entry, index) => {
    const scheme = parseSecretReference(entry.reference)?.scheme;
    const provider = scheme === undefined ? undefined : served.get(scheme);
    if (provider !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["secrets", "static", index, "reference"],
        message: `Must not name a ${scheme}:// secret while ${provider} resolves them.`,
      });
    }
  });
  if (config.platform.internalUrl !== undefined && config.http.tls === undefined) {
    context.addIssue({
      code: "custom",
      path: ["platform", "internalUrl"],
      message: "Needs http.tls: the platform answers its internal address over mutual TLS only.",
    });
  }
  if (config.platform.tenancy !== "multi") return;
  secrets.static.forEach((entry, index) => {
    if (entry.tenantIds === undefined) {
      context.addIssue({
        code: "custom",
        path: ["secrets", "static", index, "tenantIds"],
        message: "Is required with platform.tenancy multi.",
      });
    }
  });
  if (secrets.vault !== undefined && sharesProvider(secrets.vault.tenants)) {
    for (const [mount, { pathPrefix }] of Object.entries(secrets.vault.mounts)) {
      if (pathPrefix?.includes(TENANT_PLACEHOLDER) === true) continue;
      context.addIssue({
        code: "custom",
        path: ["secrets", "vault", "mounts", mount, "pathPrefix"],
        message: `Must contain ${TENANT_PLACEHOLDER} with platform.tenancy multi while several tenants use this Vault, or name one tenant.`,
      });
    }
  }
  for (const [vault, { tenants, secretPrefix }] of Object.entries(secrets.azureKeyVault?.vaults ?? {})) {
    if (!sharesProvider(tenants) || secretPrefix?.includes(TENANT_PLACEHOLDER) === true) continue;
    context.addIssue({
      code: "custom",
      path: ["secrets", "azureKeyVault", "vaults", vault, "secretPrefix"],
      message: `Must contain ${TENANT_PLACEHOLDER} with platform.tenancy multi while several tenants read this vault, or name one tenant.`,
    });
  }
});
