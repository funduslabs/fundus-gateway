# @fundusstack/service-gateway

The backend of the Gateway: its API and the MCP proxy in one service,
shipped in one image with the console module. It is built
code first on Nitro file routing,
like `service-platform` in `fundus-stack`: zod schemas in the modules validate
input and give the types, each operation is one route file, and Nitro
produces the OpenAPI document from the routes' metadata. The exported
snapshot [`openapi/v1.json`](./openapi/v1.json) is the contract; the plan it
is built to is [`.docs/api.md`](../../.docs/api.md).

## Requests

Every request reaches the service through the platform proxy, which strips
`/api/gateway`, so the service serves `/v1/…` and `/mcp/…` (.docs/api.md
§1). Probes and the platform call `/api/gateway/v1/health/*`, `/api/gateway/v1/version` and
`/.well-known/fundus-manifest` at the service address directly, and the platform
delivers its events to `/api/gateway/v1/webhooks/platform` there; Nitro serves the
OpenAPI document at `/_openapi.json`.

The service serves no file of the console module, which ships as its own
image, `module-gateway` ([its README](../module-gateway/README.md#the-image)).
In the platform's configuration, the gateway's module address is that
image's Service, not the service's origin.

| Order | Where                       | What                                                                                                   |
| ----- | --------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1     | `src/middleware/01.*`       | Trace context and the request's span (`traceresponse`), a logger with `traceId` and `spanId`           |
| 2     | `src/middleware/02.*`       | Errors handed to `src/errorHandler.ts`, written as JSON:API error documents                            |
| 3     | `authenticatedOperation(…)` | Route middleware: `describeOperation`, then the product JWT (`401`, `503` without the platform's keys) |
| 4     | `idempotency()`             | Route middleware of a creating `POST`: `Idempotency-Key` in Valkey, scoped to tenant and principal     |
| 5     | `operationResponses(…)`     | Route middleware: `406`, the written response, validated against its zod schema in tests               |

The service accepts exactly one credential: the JWT the platform signs for
the audience `gateway`, verified against
the platform's JWKS by `@fundusstack/server-sdk/http`. Tenant and principal come only
from it (`readRequestContext(event).caller`). Its `iss` must be the issuer
of the tenant origin the platform proxy forwarded the request from
(`tenantIssuers`), so there is no tenancy mode: the same configuration
serves one tenant or many. Public operations (health,
version, manifest) authenticate nothing. Permissions are checked in the
services through the platform's authorisation API, never in middleware.

The gateway never sends the JWT it received to another service (policy
§ 9.7). For the caller it calls the platform with a JWT from the token
exchange (`callerCredentials`, `serviceCredentials.exchange` of
`@fundusstack/platform-sdk`), which keeps `sub` and `tenantId` and names the
gateway in `act`. The first received JWT of a caller is kept, so later
requests reuse the exchanged token instead of exchanging again:

- an entry is keyed by the receiver (`aud`) and the caller's tenant, `sub`,
  `act`, `client_id` and `scope`, so no token serves another tenant,
  principal, client, scope or receiver;
- it is used until 10 s before the received JWT's `exp` (the SDK renews
  the exchanged JWT the same way before its own `exp`);
- a `401` of the platform to its JWT drops it, in the SDK and in the gateway,
  and the request is sent once more with a new exchange;
- at most `platform.callerTokenCacheSize` entries are kept, the oldest goes
  first;
- no token is logged.

Decisions are never cached. For its own work (events, relationships, deletions,
questions about other subjects of the tenant) it uses client credentials of
its service account, one JWT per tenant (`serviceCredentials.forTenant`).

## The MCP endpoint

`POST /mcp/{virtualServer}` (`src/routes/mcp/[virtualServer].post.ts`,
module `mcp`) speaks MCP 2026-07-28 over Streamable HTTP. Its first route
middleware, `jsonRpcErrors()`, has the `errorHandler` write every error of
the route as a JSON-RPC error with the request's id. In order: the product
JWT, `Origin` against the forwarded tenant origin (route middleware
`tenantOrigin()`), `Accept` with both media types, the body (at most
`mcp.requestBodyLimit`, one JSON-RPC message), `MCP-Protocol-Version`, the
headers compared with the body, `_meta`, the method, the virtual server by
slug in the caller's tenant, `gateway#admitted`, then the method's handler
in `mcpMethods`; `tools/list` and `tools/call` ask `gateway#admitted` in
their own one evaluation (`evaluateForCaller`), timed
in `fundus.gateway.authz.duration`, uncached and fully consistent. Handlers get an `McpRequestContext`: the caller, the virtual
server, the client (`act` and its declared info and capabilities), the
`Mcp-Param-*` headers and the message. Served today: `server/discover`,
`tools/list`, which lists the approved, pinned definitions from PostgreSQL
the caller is admitted to (`tool#admit`) and names servers whose
definitions could not be checked in `_meta`, and `tools/call`; a
notification `notifications/cancelled` is accepted with `202`. Upstream
requests are timed per method with `measureUpstream`
(`fundus.gateway.upstream.duration`).

`tools/call` (`callTool`)
resolves the exposed name among the virtual server's selected tools,
reads the tool and its server (`findCallableTool` of the servers module)
and refuses unavailable ones (`toolRefusalOf`; a tool stopped by a kill
switch, on its own or with its server, is refused as stopped from
PostgreSQL), then runs the call path in
its fixed order, one function per step: `authorizeToolCall` (one
evaluation of `gateway#admitted`, `tool#admit` and `tool#call`; the
decision `allowed`, `observed` or `denied` goes to the audit seam; observe
mode admits an ungranted call only while the server's PostgreSQL record is
observed too),
`paramHeadersOf` and `argumentErrorsOf` (the pinned input schema, Ajv in
worker threads with a one-second deadline),
`credentialHeadersOf`, the `in_flight` audit record (`openCallRecord` of
the audit module), the forward through `application.upstream`, and the
final record (`finishCallRecord`). A call that ends
before the forward is recorded by `recordToolCall` in one transaction.
A call is no event: it goes only to the audit log. A user is named by a pseudonym
of `@fundusstack/server-sdk/pseudonymization`, never by their id. A handler that forwards returns
`{ forward }`; `writeMcpReply` then answers with an event stream that opens
at once, carries `: keep-alive` every `mcp.streamHeartbeat` and relayed
progress, ends with the response, and aborts the forward when the client
goes away.

## Adding an operation

Follow .docs/api.md §4: the zod schemas in `src/modules/<module>/schemas/`,
one route file under `src/routes/v1/…` with its `defineRouteMeta`
(`operationId`, tag, `servers`, `security`, every status,
`x-fundus-permission`, `x-fundus-events`), starting its middleware with
`...authenticatedOperation("<operationId>")` and ending it with
`operationResponses({...})`. Then `pnpm openapi:export`, commit
`openapi/v1.json`, and add `features/<tag>/<operationId>.feature` covering
every documented status. Shared OpenAPI components live in
`openapi/components.json`, which `src/middleware/04.openApiComponents.ts`
adds to `/_openapi.json`.

## Layout

```
nitro.config.ts                 serverDir src, experimental.openAPI, openAPI.meta
openapi/v1.json                 snapshot of /_openapi.json, checked in CI
openapi/components.json         the shared components, added to /_openapi.json
features/<tag>/<operationId>.feature, features/flows/
scripts/exportOpenApi.ts        writes the snapshot
src/
  routes/                       one file per operation (URL-shaped names)
  middleware/                   trace context, error hand-over
  plugins/application.ts        the application context, the modules' lifecycle steps and overview reads, shutdown
  errorHandler.ts
  config/                       the products.gateway section
  modules/<module>/             services, repositories, tables, schemas, interfaces, constants, errors; imported by the defining file
  services/, repositories/, …   shared by the modules: application context, database, outbox, platform client,
                                Valkey, start, upstream client, route middleware, request context
  constants/schemaFragment.ts   the SpiceDB schema fragment of the manifest; SCHEMA_TYPES and OBJECT_PERMISSIONS name its parts
  constants/zedTokenStores.ts   which module stores the ZedToken of a SpiceDB type
  constants/lifecycleOrder.ts   the order of the modules' tenant purge and erasure steps
migrations/                     Drizzle migrations, applied at start
test/
  support/ steps/{given,when,then}/ coverage/
```

## Configuration

The service reads `products.gateway` of `fundus.config.yaml` (the file
named by `FUNDUS_CONFIG`, else `./fundus.config.yaml`) and fails at start
when it is invalid. Secrets are references (`${env:NAME}`, `${file:/path}`).

```yaml
products:
  gateway:
    platform:
      baseUrl: https://fundus.example.com # the issuer of product JWTs
      url: https://fundus.example.com # optional: where the JWKS and API are reached, if not at baseUrl; must answer as the base host
      internalUrl: https://fundus-service-platform:3000 # optional: the platform's internal address (https://<platform.internalAddress>); every call goes there over mutual TLS with http.tls as client certificate; needs http.tls
      demos:
        baseUrl: https://demo.example.com # optional: https://<platform.demos.baseDomain>, exactly when the platform has it
      clientSecret: "${env:GATEWAY_PLATFORM_SECRET}"
      callerTokenCacheSize: 10000 # callers whose exchanged JWT is kept at once; beyond it the oldest exchanges again
      webhookSecret: "${env:GATEWAY_WEBHOOK_SECRET}" # whsec_…, the secret of the platform's internalSubscribers entry; without it no platform event is handled
    database:
      url: "${env:GATEWAY_DATABASE_URL}" # application role: owns no table, no BYPASSRLS
      ownerUrl: "${env:GATEWAY_DATABASE_OWNER_URL}" # migration role: creates gateway, owns its tables
      poolSize: 10
      exportPoolSize: 2 # connections of audit exports, apart from poolSize
      connectionTimeout: 10s # how long a request waits for a connection before it fails
    valkey:
      url: "${env:GATEWAY_VALKEY_URL}" # shared by every replica
    logLevel: info
    http:
      shouldValidateResponses: false
      trustedProxies: []
      tls: # optional: mutual TLS inside the installation (see below); plain HTTP without it
        certificateFile: /run/fundus/tls/tls.crt # the gateway's certificate of the internal authority, for server and client
        privateKeyFile: /run/fundus/tls/tls.key
        authorityFile: /run/fundus/tls/ca.crt # the internal authority
        reloadInterval: 1m # renewed files are used without a restart
    durations:
      readinessTimeout: 2s
      idempotencyRetention: 24h
    outbox: # delivery of events and relationship changes to the platform
      batchSize: 20
      maxAttempts: 10 # then the message is dead and stays for inspection
      poll: 1s
      retry: 5s # doubled with every further attempt
      lease: 1m
      retention: 7d # delivered messages
    definitionChecks: # tool definitions compared with their pinned hashes
      interval: 5m # between two checks of an approved or blocked server
      poll: 10s # pause of a replica's checker when nothing was due
      lease: 2m # a claimed check stays with its replica; above upstream.discoveryTimeout
      batchSize: 10 # checks one replica runs side by side
    telemetry: {} # otlp (off) and prometheus (127.0.0.1:9464; a taken port stops the start), see @fundusstack/server-sdk/http
    wayOut: # required: every call to a URL a tenant entered leaves through the platform's proxy
      url: https://fundus-service-proxy-way-out:3001 # its way out; https is called over mutual TLS with http.tls
    upstream: # requests to upstream MCP servers
      isHttpAllowed: false # http upstream URLs, and http authorization servers on loopback; https only otherwise; development and tests only
      timeout: 60s # per upstream request; a server may get up to maxTimeout
      maxTimeout: 60s
      discoveryTimeout: 25s # every page of a tool discovery; keep it a few seconds below the platform proxy's timeout
      responseSizeLimit: 10485760 # bytes, decoded
      maxResponseSizeLimit: 10485760
    mcp: # the MCP endpoint /mcp/{virtualServer}
      requestBodyLimit: 1048576 # bytes of one request body; 413 above it
      streamHeartbeat: 15s # keep-alive comment on a forwarded call's stream; below the platform proxy's idle timeout
    templates: # catalog templates
      files: [] # JSON files with one template each, next to the shipped ones: the installation's own MCP servers
    audit: # required: the audit log of calls
      erasureJournal: # a database of its own, kept out of the backups of `database`
        url: "${env:GATEWAY_JOURNAL_URL}" # application role
        ownerUrl: "${env:GATEWAY_JOURNAL_OWNER_URL}" # creates the schema gateway_journal at start
      sweeper: # finalises records left in_flight (a lost replica, a failed final write) as unknown
        poll: 30s
        grace: 2m # after upstream.maxTimeout
        batchSize: 50
      reidentification: # four-eyes re-identification
        revealWindowHours: 24 # 1 to 168: how long after its approval the requester can reveal the identity, once
        sweepInterval: 1m # how often a replica closes requests and approvals past their deadline
        # restoredAt: 2026-12-02T10:00:00Z # after restoring a backup: closes every earlier re-identification; leave it set
    keyManagement: # required: master key of the data keys, which encrypt people's tokens and the pseudonym keys (@fundusstack/server-sdk/secrets)
      type: file # key files, also a mounted Kubernetes secret
      active: k1
      keys:
        k1: /run/secrets/gateway_master_key # base64 of 32 bytes (openssl rand -base64 32)
      # or the transit engine of OpenBao or HashiCorp Vault:
      # type: transit
      # address: https://openbao.example.com:8200
      # key: fundus-gateway # aes256-gcm96; mount: transit by default
      # tokenFile: /var/run/openbao/token # or token: "${env:OPENBAO_TOKEN}"
    connections: # people's connections to target systems with OAuth; their tokens need keyManagement
      encryptionKeys: # deprecated: only decrypts tokens from before data keys; remove once moved
        active: k1
        keys:
          k1: "${env:GATEWAY_CONNECTION_ENCRYPTION_KEY}"
      authorizationTtl: 10m # how long a person may take to authorize at the target
```

A server's credential is a secret of the platform. It is configured with
`PATCH /v1/servers/{id}/credentials` as `secret://<folder>/<NAME>`, never
as a value. `saveServerSecrets` binds the secret to `gateway/server:<id>`
for the caller (`createSecretBinder` of `@fundusstack/platform-sdk`), who
needs the right `use` on it, before anything is resolved or written, and
ends a binding the server no longer needs: after another secret, a new URL
or the removal of the server. What a crash leaves behind, one replica ends
every `durations.secretBindingSweep` (`startSecretBindingSweeper`).

The gateway resolves the secret as itself (`createSecretClient`) for each
upstream request (discovery, definition check, call) and sends it as
`Authorization: Bearer` or in a named header. A value stays in the memory of
the process only, for a minute, or up to 15 minutes while the platform or
the secret's source does not answer; it is never stored, logged, answered or
put in an event. The platform delivers an event about a secret to one
replica, which passes it on to the others through the Valkey stream
`gateway:secret-events` (`createSecretEventRelay`) before it answers, so
a replaced or unbound secret counts at once everywhere. The stream names
secrets, never values, and its entries go after 15 minutes.

A credential the gateway cannot get refuses the call with `-31004`
`credential_unavailable`, the code (`secret_not_bound`,
`secret_source_unavailable`, …) and the next step.

### Mutual TLS

The platform and `service-proxy` reach every product origin over mutual TLS only. With `http.tls` the
gateway serves only HTTPS with its certificate of the installation's internal authority
(`@fundusstack/server-sdk/mtls`) and answers `403` `forbidden` to every request whose connection presented no client
certificate of that authority, with two exceptions: `GET` and `HEAD` of `/api/gateway/v1/health/live` and
`…/health/ready`, which the kubelet and the image's health check probe without one, and `POST
/api/gateway/v1/webhooks/platform`, which the platform posts to its internal subscribers without a
client certificate and which is authenticated by its Standard Webhooks signature before anything else is
read. The platform verifies the gateway's certificate there with its trusted authorities, so it must trust
the internal authority (e.g. `NODE_EXTRA_CA_CERTS` in its container). The files are read again after a
change (`reloadInterval`), so a renewed certificate is used without a restart. A gateway that cannot read
them does not start.

With `platform.internalUrl` (which needs `http.tls`) every call of the gateway to the platform goes to
the platform's internal address over mutual TLS, with the same certificate as client certificate: its API
(`internalUrl` of `@fundusstack/platform-sdk`), its token endpoint, the JWKS the JWTs are verified with,
the event intake and the authorisation API of the outbox, and the confirmation of deletions. The platform
takes the tenant from the JWT there. Without it the gateway calls the platform at `platform.url` (else
`baseUrl`) with plain `fetch`.

### Data keys

The gateway encrypts what it keeps itself with `@fundusstack/server-sdk/secrets`
(envelope encryption): the tokens of people's connections, the secrets of
OAuth clients it registered, and the pseudonym keys. AES-256-GCM with the data key of the
tenant binds each to its tenant and row, so a ciphertext copied elsewhere
does not decrypt. The data keys, one per tenant in
`secrets_data_key`, are wrapped by the master key of `keyManagement` (a key
file, also a mounted Kubernetes secret, or the transit engine of OpenBao or
HashiCorp Vault) and kept unwrapped in memory for `durations.dataKeyCache`
(1 minute). The tenant purge deletes the tenant's data keys, so no backup
can decrypt anything of it any more. A transit server is
checked by `/api/gateway/v1/health/ready` (`key-management:connection`).

**Rotating the master key** needs nothing to be encrypted again: every
replica wraps every data key with the active master key when it starts
(logged as "data keys wrapped with the active master key").

1. Key file: add the new key to `keyManagement.keys` on every replica and
   restart; then make it `active` and restart again. Transit: rotate the
   key in the server (`POST <mount>/keys/<key>/rotate`) and restart.
2. Once a replica has logged the rewrap, remove the old key file, or set
   the transit key's `min_decryption_version`.

The token of transit needs `update` on `<mount>/encrypt/<key>` and
`<mount>/decrypt/<key>` and `read` on `<mount>/keys/<key>`. Back up the
master key like the database: without it no token and no pseudonym key can be read.

The pseudonym key of each tenant is generated by the gateway and stored
encrypted with the tenant's data key (`audit_pseudonym_tenant_key`), so it
is backed up with the database; losing the master key makes every
pseudonym unlinkable. The erasure journal must be kept at least as
long as the longest backup of the gateway's database.

An `oauth_per_person` server is called with the token of the person who
calls. A person starts connecting with
`POST /v1/connection-authorizations`; the target's authorization server is
discovered from the server's Protected Resource Metadata (or the issuer of
its OAuth configuration): the gateway asks the server for its tools without
a credential and follows the `resource_metadata` of the `401` challenge, or
reads the well-known URLs when it names none. A client is registered there
(or the configured one used), once per server. The target redirects to
`/v1/connection-authorizations/callback/{serverId}` through the platform;
the tokens are stored encrypted with the data key of the tenant
(`keyManagement`), renewed before they expire, and a
connection the target no longer renews is removed. A call without a connection answers `-31004` with the link to
"My connections", where `GET /v1/connections` lists the person's own
connections and `DELETE /v1/connections/{id}` revokes one at the target
and deletes its tokens. The secret of a client the gateway registered is
encrypted the same way. A gateway that encrypted tokens with the key ring
`connections.encryptionKeys` before keeps reading them with it, and every
start moves them and the registered clients' secrets to the data keys
(`connections moved to data keys` in the log); once a start moves none,
remove `connections.encryptionKeys`.

The platform delivers `platform.user.deleted`, `platform.user.deactivated`,
`platform.tenant.updated`, `platform.tenant.purge_due`,
`platform.product.enabled`, `platform.product.disabled` and
`platform.product.purge_due`, and the events about secrets
`platform.secret.updated`, `platform.secret.deleted`,
`platform.secret_binding.deleted` and `platform.secret_source.updated`, to
`POST /api/gateway/v1/webhooks/platform` at the service address
(subscribe to `platform.user.*`, `platform.tenant.updated`,
`platform.tenant.purge_due`, `platform.product.*` and those four; signed with `platform.webhookSecret`; module
`lifecycle`). Each delivery is handled once, by its `webhook-id`. A deleted
person's grants are revoked, their kill switches ended, their connections
revoked at the target, the open re-identifications of their pseudonym
closed and the pseudonym's mapping forgotten; a deactivated person's
connections are revoked. While the tenant is not `active` (suspended,
marked for deletion) or the gateway is disabled for it, its definition
checks pause, and they resume, due at once, when both are active again
(`lifecycle_tenant_state` keeps the latest of each, so a late event
changes nothing). `platform.tenant.purge_due` and
`platform.product.purge_due` of the gateway delete all the tenant's data,
its pseudonym keys included, and confirm the deletion to the platform
(`handleDeletionEvent` of `@fundusstack/platform-sdk`); the tenant's
requests answer `503` `tenant_purging` meanwhile. Whether a tenant has the
gateway is the platform's data: the platform enables the product per
tenant.

The lifecycle module imports no other module: each module registers its
steps (`ModuleLifecycleSteps` in its `constants/`), the plugin collects them
into `context.lifecycle`, and `constants/lifecycleOrder.ts` is the one place
that states the order of the tenant purge and of a person's erasure. The
service does not start when a step it names is not registered or a
registered step is not named.

The overview module imports no other module either: what it counts, lists
and checks of the others (`OverviewReads`) reaches it as `context.overview`,
which the plugin fills.

Catalog templates ship in `src/constants/`; the files of
`templates.files` add the installation's own. Every template is validated
at start: the service does not start with an invalid one or with an id
used twice. The features load the templates of
`test/support/testTemplates.ts` this way, for the stub MCP server.

| Template         | Server                                                   | Research                                                                          |
| ---------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `atlassian-rovo` | Jira and Confluence, Atlassian Rovo MCP Server (FUN-108) | the comment of [atlassianRovoTemplate.ts](src/constants/atlassianRovoTemplate.ts) |

Opt-in templates are not shipped: an installation lists their file in
`templates.files`. They wait for a check against the vendor's real server.

| Template        | Server                                                    | File and research                                                                                                                          |
| --------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `servicenow`    | ServiceNow MCP Server Console, Quickstart server (FUN-87) | [.docs/templates/servicenow.json](../../.docs/templates/servicenow.json), [servicenow.md](../../.docs/templates/servicenow.md)             |
| `microsoft-365` | Microsoft 365, Microsoft's Work IQ MCP server (FUN-86)    | [.docs/templates/microsoft-365.json](../../.docs/templates/microsoft-365.json), [microsoft-365.md](../../.docs/templates/microsoft-365.md) |

The gateway connects to no URL a tenant entered. Every request to an
upstream MCP server (discovery, definition checks, `tools/call` with its
streamed answer, progress and cancellation) and to the authorization server
of a target system (metadata, registration, tokens, revocation) goes
through the way out of the platform's proxy (`wayOut.url`, policy § 9.5
(6)), with the gateway's JWT for the tenant (`client_credentials` with
`audience=gateway`). The way out refuses loopback, the metadata addresses of
cloud providers, the installation's own cluster networks and every network
its configuration blocks, also after a redirect or a changed DNS answer, as
it checks the address it connects to; it follows no redirect, so the
gateway's own rule for redirects (`307`/`308` to the server's origin) sends
each hop as a new call. It presents the tenant's client certificate to a
server that asks for one, which must have a server certificate of a public
authority. Private networks are reachable unless the way out blocks them.

What the way out refuses or cannot reach keeps the existing error codes: a
refused address, also one the platform blocks because a connector left it,
is `upstream_address_forbidden` (`422`
`server_url_refused` at registration) and `oauth_url_forbidden`, a target
that cannot be reached `upstream_unreachable` or `upstream_timed_out`
(`discovery_failed` at registration) and `oauth_target_unavailable`. A way
out that cannot be reached, or that refuses the gateway itself, is `503`
`upstream_guard_unavailable` and is logged. The gateway's own checks stay:
a server's URL must be `https` (or `http` with `upstream.isHttpAllowed`)
without user info, and an authorization server's `https`.

The time and size limits are the gateway's (`upstream.timeout`,
`upstream.responseSizeLimit`) on top of the way out's: its
`durations.forwardTimeout` until the target answers with its headers and
`durations.forwardIdleTimeout` while a streamed answer is silent. A tool
whose answer takes longer than `forwardTimeout` to start, or whose stream
stays silent longer than `forwardIdleTimeout`, needs those raised in the
platform's proxy.

The platform serves its JWKS on its tenant hosts, its operator address and
its internal address. With `platform.internalUrl` the gateway reads it
there over mutual TLS; without it `platform.url` must reach the platform
under the name of `baseUrl`, and an address such as `http://platform:3000`
gets `404` from the platform, so every authenticated request answers `503`.

An installation can have its demos below a domain of their own
(`platform.demos.baseDomain`). The gateway then needs that address too, as
`platform.demos.baseUrl` (scheme, domain and port, no path): it sends a JWT
only for a tenant that is `baseUrl`, directly below it, or directly below
`demos.baseUrl`. Without the setting every call to the platform for a demo is
refused before it is sent, the confirmation of its deletion included. A
deeper level or a name that only ends alike is no tenant. The domain must
have the scheme of `baseUrl`, and `baseUrl` may be neither at nor below it.

`@fundusstack/server-sdk/config` reads only top-level sections, so the service reads
`products` and validates its own key; the secret references of other
products under `products` must therefore resolve in the gateway's
environment as well.

## SpiceDB schema

`schemaFragment` is the `schema` of the manifest; the platform composes it with its own schema. It declares
`gateway/gateway` (person kill switch, `admitted`, and `count_tool_calls`, which only a service of the
installation holds that the tenant has enabled), `gateway/server`, `gateway/tool` and `gateway/prompt`. Every
definition has `relation tenant: tenant` and every permission ends with `& tenant->member`. Virtual servers are no
SpiceDB object.

`SCHEMA_TYPES` holds the object types and `OBJECT_PERMISSIONS` the per-object permissions
(`gateway/<definition>#<permission>`) with which the service writes relationships and checks permissions. Rename one
together with the fragment. The features check both: the platform composes the fragment into a real SpiceDB, and a
name that the fragment does not have fails every scenario that needs the permission. Other products and modules see
only the tenant-wide permissions and their SpiceDB names, in `@fundusstack/gateway-sdk/contracts`.

## The upstream client

`createUpstreamClient` is the client for upstream MCP servers: MCP 2026-07-28 over Streamable HTTP, with a fallback to
the legacy versions 2025-03-26 to 2025-11-25. The service creates it at start (`application.upstream`). It offers
`listTools` (every page, fresh), `callTool` (one round, JSON or event stream) and `close`.

Nothing of the client throws: every request returns an `IResult`. The error, an `IUpstreamError`, has a code of
`UPSTREAM_ERROR_CODES` with its status (`502` for answers, `504` for silence, `499` for a cancelled request) and
`details` (`maxResponseBytes`, `timeoutMs`, the HTTP `status`) that the MCP endpoint reports; limits or headers the
client must not send are `internal`.

No incoming request reaches the client, so a client's token cannot reach an upstream server. Lint keeps it so
(`.oxlintrc.json`): the files of the client import neither the request context nor the application context, a module or
Nitro. Add a new file of the client to that list.

- **Requests are built, never copied**:
  `Content-Type`, `Accept`, `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`
  and `Mcp-Param-*` (Base64 as `=?base64?…?=` when not printable ASCII), a
  child `traceparent` of the caller's trace, and `_meta` with the protocol
  version, the gateway as `clientInfo`, the capabilities it will relay and
  the client's progress token. The caller supplies the target system's
  credential as headers per request; headers that would replace a protocol
  header are refused. The client sees no incoming request, so a client's
  token cannot reach an upstream server.
- **Answers** come as JSON or on an event stream: `notifications/progress`
  for the call's progress token goes to `onProgress`, every other
  notification is dropped; an event the stream ends without a blank line is
  discarded. A response must carry the request's id and exactly one of
  `result` and `error` (`id: null` only on an HTTP error). Results,
  `isError` results and JSON-RPC errors of `tools/call` are passed through
  unchanged; a cancelled call never returns one.
- **Limits** per upstream request: the timeout until the answer is
  complete, and the response size counted on the decoded bytes. A server's
  own limits are capped at the operator's maxima. Cancelling (`signal`)
  ends the request.
- **Sending**: every request goes through `send`, with the server's
  `tenantId`, and comes back as `fetch` answers: its body decoded, no
  redirect followed. The service sends through the way out of
  `service-proxy` (`createWayOutFetch` of `@fundusstack/server-sdk/http`), which
  checks the address it connects to and presents the tenant's client
  certificate (policy § 9.5 (6)); `send` maps the way out's refusals to
  upstream error codes. Redirects are followed only as `307`/`308` to the
  server's own origin without user info, at most 3 times, their bodies
  unread, each as a request of its own, which the way out checks again.
  `https` only, unless `isHttpAllowed`. `close` cancels every running request
  and refuses later ones.
- **Legacy servers** (2025-03-26 to 2025-11-25), following the backward
  compatibility rules of Streamable HTTP 2026-07-28 (`createEraRouter`):
  every server is asked in 2026-07-28 first. A server that answers `400`
  without a recognized modern error (`-32020` to `-32022`) gets an
  `initialize` offering 2025-11-25 and `notifications/initialized`, also
  when its URL was known as modern, since the server behind it can change.
  When it agrees to one of `LEGACY_PROTOCOL_VERSIONS`, it is known as legacy
  and the request is sent again in its session. Otherwise the first answer
  stands, and a server that answers `initialize` with another version is
  `upstream_protocol_error`. The era is kept per URL (at most 10,000), so a
  legacy server is probed once. A server known as legacy that no longer opens a
  session, or refuses its version with `-32022`, is asked in 2026-07-28 again
  in the same request. Legacy requests carry the negotiated
  `MCP-Protocol-Version` and the `Mcp-Session-Id`, not `Mcp-Method`,
  `Mcp-Name` or `Mcp-Param-*`. Their `_meta` keeps only the progress token,
  and `requestState` and `inputResponses` are dropped
  (`createLegacySessions`). A session belongs to one tenant, URL and
  credential (its hash), and at most 1,000 sessions are kept. Concurrent
  requests share one `initialize`, and a `404` in a session opens a new one
  and sends the request again, once. Redirects, limits, the way out and
  `401` work as for 2026-07-28. Requests of the server on a legacy stream
  (sampling, elicitation) are dropped: the gateway announces no client
  capabilities.
- **`listTools`** fetches every page afresh (no cache), all
  pages within one response size limit; more than `maxPages` pages (100), a
  repeated cursor or a tool listed twice is `upstream_protocol_error`, and a
  JSON-RPC error is `upstream_rpc_error` with its code only.

## Data and events

The data layer:

- Schema `gateway`, migrated at start by the migration role under an
  advisory lock (forward only); `/api/gateway/v1/health/ready` fails until then. The
  application role owns no table and has no `BYPASSRLS`; the service
  refuses to serve otherwise.
- Every table has `tenant_id`, keys starting with it and forced row-level
  security on `app.tenant_id`. Services open
  `withTenantTransaction(context, work)`, which takes the tenant from the
  product JWT only; repositories are the only code that touches tables and
  filter by `tenant_id` themselves.
- Tables live in `src/modules/<module>/tables/`, or in `src/tables/` when several
  modules read them, named `<module>_<entity>`.
  oxlint refuses imports of another module's `tables/` or `repositories/`.
  New table: add it there, run `pnpm db:generate`, add `FORCE ROW LEVEL
  SECURITY` to the generated migration by hand.
- A state change queues its event, in the plain envelope and parsed with
  the contracts' `eventSchema`, and its relationship changes in
  `gateway.outbox_message` in the same transaction
  (`gatewayOutbox.emitEvent` of `src/services/gatewayOutbox.ts`). Each replica's dispatcher
  delivers events to the platform (`POST /events`; for fundus-platform 0.2
  under the earlier type, `earlierPlatformEventOf`) and relationship changes
  to `/authz/relationships`, with the service account's JWT of the tenant; the
  service also applies a change's relationships right after its commit.
  Relationship changes of a tenant are delivered strictly in order. When an
  older one waits in backoff, the change after it does not wait for the next
  retry: the service delivers the older one first and then its own
  (`src/services/expediteQueuedRelationships.ts`). One that is refused again
  keeps its attempts and its schedule.
- The audit module keeps one `audit_record` per call, the deadline of each
  `in_flight` one in `audit_in_flight` (read by the sweeper), and the mapping tables
  of `@fundusstack/server-sdk/pseudonymization` (`audit_pseudonym_*`, a custom
  migration); the erasure journal is in its own database, schema
  `gateway_journal`, created at start. It also
  serves the audit API: the list with its filters, one record with the
  explanation of its decision, and the export as JSON lines or OCSF 1.10.0
  events from one snapshot on a pool of its own.
  `audit_tool_call_totals` keeps the one answer of `countToolCalls` per
  tenant and day (`TOOL_CALL_TOTALS_RULES` has its limits), so a day is never
  counted for a second list of users; the next count deletes the answers of
  days that can no longer be asked for. The pseudonyms of the named users are
  looked up in transactions that are rolled back, so none is created.
- The lifecycle module keeps the platform events it handled
  (`lifecycle_delivery`) for 30 days. `startLifecycleSweeper` forgets the
  older ones of every tenant, every `durations.lifecycleSweep`, and what a
  deleted tenant still has in the outbox. `tenant_purge` marks a tenant whose data is
  being purged, read by every request transaction together with its tenant
  setting.
- The reidentifications module keeps `reidentifications_request` and the
  deadlines of open requests in `reidentifications_deadline`, which the
  sweeper reads across tenants (`app.reidentification_sweeper`); reason,
  decision and comment are in the request's approval in `approvals_request`
  (subject `pseudonym`), which `/v1/approvals` never shows.

## Running and testing

```bash
pnpm build             # Nitro build into .output/
pnpm start             # node .output/server/index.mjs; PORT (default 3000), FUNDUS_CONFIG
pnpm openapi:export    # after pnpm build: writes openapi/v1.json
pnpm openapi:check     # export, then fail on a diff
pnpm test:smoke        # build the image, then only the scenarios tagged @smoke, a quick check while developing
pnpm test:features     # build the image, then Cucumber against it (needs Docker)
pnpm test:files features/mcp/callTool.feature   # only the feature files named, against the image built last
pnpm db:generate       # the next migration from the tables/ folders
```

The scenarios tagged `@smoke` are the smoke tests: one happy path per capability, the call path and one check that tenants
stay apart. `pnpm test:smoke`
builds the image and runs only these, without the check of the contract coverage, which needs every scenario. Tag the
main scenario of a new capability `@smoke`; leave out refusals, variants and scenario outlines, and keep the set at
40 scenarios at most. Every other scenario needs no tag: `pnpm test:features` runs them all, the smoke tests
included, and is part of `pnpm check`, which CI runs on `release/*` branches.

The features are black-box: PostgreSQL and Valkey run in
containers, and the service runs as the image built from its `Dockerfile`
(`test/buildImage.sh`, with a tag of its own per checkout,
`test/support/service/gatewayImage.ts`; `SERVICE_GATEWAY_IMAGE` names one that is built already), started with Testcontainers
with a test configuration and reached only through its ports. Each gateway
container shares the network namespace of a small Node container, which
publishes its ports and forwards every port the run exposes
(`test/support/service/hostPorts.ts`): those of the data stores and the
stub servers straight to their containers over the Docker network, those
of the test process through Testcontainers' tunnel. So
the gateway reaches PostgreSQL, Valkey, the platform and the stub servers
at `127.0.0.1:<port>`, the same addresses the test configuration and the
scenarios name. The platform is the fake platform of
`@fundusstack/testing-sdk` with its own SpiceDB. Scenarios call the service
through the fake platform's proxy (`"alice" calls GET "/v1/me" on
"gateway"`) or directly with a product JWT it mints. Steps never import
`src/`. Scenarios that reach an upstream MCP server start a stub MCP
server, a real MCP server in the stub container of the Cucumber process
(`test/support/stubs/`, which runs `servers/serveStubs.ts`; see "The stub
servers" below), and so do those of OAuth authorization servers (`Given an
MCP server "jira" with the tools "search"`, its URL as `{jira}`); requests
with headers of their own (`If-Match`, `Idempotency-Key`) go through the
fake platform's proxy with `… with the header "If-Match" "{serverEtag}"`.
Cucumber runs 4 workers (`parallel` in `cucumber.json`; `FEATURES_PARALLEL`
sets another number, 2 in CI), each with its own
containers, fake platform, stub container and gateway container; every scenario starts with
a reset fake platform and empty gateway tables, so the servers of earlier
scenarios do not keep the service's background workers busy.
`pnpm test:files features/mcp/callTool.feature` runs only the files named
(`callTool.feature:60` only the scenario at that line) in one worker, against the
image `test/buildImage.sh` built last in this checkout. It uses the profile `files` of
`cucumber.json`, which has no `paths`: Cucumber adds the files on the command
line to those of the default profile and would run the whole suite.

The gateway and the data stores run in Docker, whose clock can differ from
the test process's (a virtual machine on macOS): a step that needs the
present time of the gateway or the database reads it from the database.

### The real platform

Scenarios tagged `@platform` (`features/platform/` and the folders that
have moved over: `approvals/`, `audit/`, `me/`, `overview/`, `templates/`, `virtual-servers/`) run against the real platform instead of the
fake one (06 Testing § 6.3 (7)). Each worker starts
it on a Docker network of its own (`test/support/platform/`): the images of
`service-platform`, `service-proxy` and `service-smtp-mail` that
`deploy/compose.yaml` pins (`FUNDUS_PLATFORM_IMAGE`, `FUNDUS_PROXY_IMAGE`,
`FUNDUS_SMTP_MAIL_IMAGE`, so they follow every move to another platform),
with SpiceDB, Mailpit behind the SMTP mail service, PostgreSQL and Valkey of
their own and mutual TLS of one internal authority, as the Compose bundle runs
them, and a recording webhook endpoint (`webhook-receiver`, a plain Node
container). The platform's deliveries to it leave through
`service-proxy`'s way out, whose cluster network is therefore a
documentation range, and the platform allows plain `http` endpoints. A second gateway container, with databases of its own, joins that
network as `gateway`, the product's origin, and calls the platform at
its internal address.

The platform's steps (`test/steps/platformSteps.ts`) keep the texts of
`defineFakePlatformSteps` and pick the platform by the tag. On the real
platform, the operator creates a fresh tenant per organisation and enables
the product, its owner accepts the mailed invitation, creates the users and
service accounts and grants their permissions. Each user signs in with the
mailed code; each service account gets a client secret and, with the grant
`client_credentials`, an access token (`fcat_…`) for the product. Calls go
through `service-proxy` at the tenant's host, with the user's session as
a browser behind TLS termination sends it (`Origin` and `X-Forwarded-Proto`
`https`) or with the service account's token, and the platform mints the
product JWT and answers every permission check, so the scenarios test the
whole chain. A call through an application carries the OAuth access token
(`foat_…`) the user gave it: the application registers itself as a public
client, the user authorizes it with PKCE and approves the consent, and it
exchanges the code, once per scenario. Once the product is enabled for a
tenant, its owner subscribes the webhook receiver to `gateway.*`
(`POST /webhook-subscriptions`), so the events the platform received are
the ones it delivered to that tenant's endpoint. The platform's deletion
period is one second: the operator marks a tenant for deletion or disables
the product, then starts the final deletion, and the steps wait until the
platform no longer waits for the gateway's confirmation
(`unconfirmedServices`). Not yet set up there: direct calls with a minted
JWT.

### The stub servers

`test/support/stubs/servers/` holds the stub servers of the features, the
local demo (`scripts/demo/`) and the Compose smoke test
(`scripts/smoke-test/`). They import nothing but Node, so each runs on a
plain Node image with only that folder copied or mounted in.

- `startStubMcpServer({ tools, pageSize, requiredToken, authorizationServer, listError, listDelayMs })`
  serves `tools/list` (paged) and `tools/call` at `/mcp`. Each tool's answer
  is configurable (`StubAnswer`): a result or JSON-RPC error, JSON or an
  event stream with progress, raw stream `frames`, a delay, padding, gzip, or
  an HTTP error status, with or without a JSON-RPC error. It records every request (`requests`), counts
  connections closed before the answer (`closedEarly`), changes its tools at
  runtime (`setTools`), redirects (`setRedirect`), speaks a legacy version
  (`legacy`, changed at runtime with `setLegacy`) whose sessions it can forget
  (`endSessions`), and with `requiredToken`
  or `authorizationServer` answers `401` with
  `WWW-Authenticate: Bearer resource_metadata="…"` and serves that Protected
  Resource Metadata (with `metadataAt`, only at the well-known path or only
  at another one that the challenge names). Like a strict server it answers `400` when
  `MCP-Protocol-Version`, `Mcp-Method` or `Mcp-Name` (decoded) do not match
  the body.
- `startStubAuthorizationServer()` is the OAuth authorization server of
  servers people connect to. Both listen on `127.0.0.1` and name it in their
  URLs unless `host`, `port` and `origin` say otherwise.
- `startStubWayOut()` stands in for the way out of `service-proxy`: it
  passes each call on to the URL of `X-Fundus-Url`, streamed both ways and
  without following redirects, accepts only a JWT for `proxy` with a
  `tenantId` (unverified), refuses the metadata addresses of cloud providers
  and records every call with its tenant. Unlike the real one it reaches
  loopback, where the stub servers are.
- `serveStubs.ts` runs them in the stub container of a Cucumber process
  (`test/support/stubs/startStubContainer.ts`): it starts the stub way out on
  `WAY_OUT_PORT` and the stub servers on request on a range of ports, names
  `http://127.0.0.1:<port>` in their URLs and lets the steps read and change
  them over an HTTP control port. A closed server's port goes to a later
  one, except that of an MCP server that ever spoke a legacy version: the gateway
  remembers the version per URL, so the next server at that URL would get one
  request more, in the old session.

Every scenario names what it covers by tags (policy § 6.3 (5)):
`@operation:<operationId>:<status>` for each documented status of an operation
it calls in a `When` step, and `@event:<type>` for each event of the gateway
it sees published and each platform event it delivers. In an outline the tags
stand on the `Examples:` block. `pnpm tests:missing` (part of `pnpm
check:push`) fails when a documented status of `openapi/v1.json`, an event of
the manifest or a platform event the service acts on has no tagged scenario.
It lists the events the manifest declares for later features and the gateway
does not publish yet (prompts and the expiry of audit records), and fails once
one of them has a tagged scenario or is no longer declared. The gateway receives no
webhook of a third party and exposes no MCP tool of its own, so it has no
`@webhook:` or `@mcp:` tags.

The contract suite of `@fundusstack/testing-sdk` runs with
them: `authentication`, `dataIsolation`, `deletion`, `events`, `manifest`,
`system` and `webhooks` from
`node_modules/@fundusstack/testing-sdk/features/contract/` (`cucumber.json`),
configured in `test/steps/contractSteps.ts`, which registers the database
features `dataIsolation` and `deletion` with `defineDatabaseContractSteps` in
the same run. After the run, `scripts/checkContractCoverage.ts` fails unless
every operation that addresses a tenant's resource by path was probed from
another tenant. `webhooks` runs
against `POST /api/gateway/v1/webhooks/platform`; `deletion` delivers
`platform.tenant.purge_due` and `platform.product.purge_due` there after
`createData` put a row of the tenant into every tenant table;
`localization` joins once the service has message catalogs. Instead of the
suite's `moduleBoundaries`, the lint rules `fundus/no-module-import` and
`fundus/no-foreign-table` of `scripts/oxlintPlugin.ts` keep the modules apart.
