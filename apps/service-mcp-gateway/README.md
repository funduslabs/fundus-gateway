# @funduslabs/service-mcp-gateway

The backend of the MCP Gateway: its API and the MCP proxy in one service,
shipped in one image with the console module (ADR G-0011 §2.1). It is built
code first on Nitro file routing
([ADR G-0013](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0013-code-first-services.md)),
like `service-platform` in `fundusstack`: zod schemas in the modules validate
input and give the types, each operation is one route file, and Nitro
produces the OpenAPI document from the routes' metadata. The exported
snapshot [`openapi/v1.json`](./openapi/v1.json) is the contract; the plan it
is built to is [`docs/api.md`](../../docs/api.md).

## Requests

Every request reaches the service through the platform proxy, which strips
`/api/mcp-gateway`, so the service serves `/v1/…` and `/mcp/…` (docs/api.md
§1). Probes and the platform call `/health/*`, `/version` and
`/fundus-manifest.json` at the service address directly; Nitro serves the
OpenAPI document at `/_openapi.json`.

The console module (`apps/module-mcp-gateway`) is part of the build: Nitro
copies its `dist/` into `.output/public/` and serves it below
`/module/<version>/`, `<version>` being the manifest's (ADR G-0016 §3.2),
with `ETag` and `Last-Modified`. The platform fetches these files without
credentials and serves them to browsers; they are not operations of the
API. `pnpm build` fails when the module has not been built, or was built
for another version (Turborepo builds it first).

| Order | Where                       | What                                                                                                   |
| ----- | --------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1     | `src/middleware/01.*`       | Request id and trace context (`X-Request-Id`, `traceresponse`, the request's span)                     |
| 2     | `src/middleware/02.*`       | Access log: one line per request                                                                       |
| 3     | `src/middleware/03.*`       | Errors handed to `src/errorHandler.ts`, written as JSON:API error documents                            |
| 4     | `authenticatedOperation(…)` | Route middleware: `describeOperation`, then the product JWT (`401`, `503` without the platform's keys) |
| 5     | `idempotency()`             | Route middleware of a creating `POST`: `Idempotency-Key` in Valkey, scoped to tenant and principal     |
| 6     | `operationResponses(…)`     | Route middleware: `406`, the written response, validated against its zod schema in tests               |

The service accepts exactly one credential: the JWT the platform signs for
the audience `mcp-gateway` (ADR G-0011 §6.7, G-0012 §4), verified against
the platform's JWKS by `@funduslabs/server`. Tenant and principal come only
from it (`readRequestContext(event).caller`). Public operations (health,
version, manifest) authenticate nothing. Permissions are checked in the
services through the platform's authorisation API, never in middleware.

## Adding an operation

Follow docs/api.md §4: the zod schemas in `src/modules/<module>/schemas/`,
one route file under `src/routes/v1/…` with its `defineRouteMeta`
(`operationId`, tag, `servers`, `security`, every status,
`x-fundus-permission`, `x-fundus-events`), starting its middleware with
`...authenticatedOperation("<operationId>")` and ending it with
`operationResponses({...})`. Then `pnpm openapi:export`, commit
`openapi/v1.json`, and add `features/<tag>/<operationId>.feature` covering
every documented status. Shared OpenAPI components live in
`src/routes/_openapi/components.get.ts`.

## Layout

```
nitro.config.ts                 serverDir src, experimental.openAPI, openAPI.meta
openapi/v1.json                 snapshot of /_openapi.json, checked in CI
features/<tag>/<operationId>.feature, features/flows/
scripts/exportOpenApi.ts        writes the snapshot
src/
  routes/                       one file per operation (URL-shaped names)
  middleware/                   request id, access log, error hand-over
  plugin.ts                     the application context and shutdown
  errorHandler.ts
  config/                       the products.mcp-gateway section
  http/                         route middleware, request context
  modules/<module>/             services, mappers, schemas, interfaces, index.ts
  shared/                       application context, database pool, Valkey, readiness, upstream client
test/
  support/ steps/{given,when,then}/ coverage/
```

## Configuration

The service reads `products.mcp-gateway` of `fundus.config.yaml` (the file
named by `FUNDUS_CONFIG`, else `./fundus.config.yaml`) and fails at start
when it is invalid. Secrets are references (`${env:NAME}`, `${file:/path}`).

```yaml
products:
  mcp-gateway:
    platform:
      tenancy: multi # single (default) or multi, as the platform's tenancy.mode
      baseUrl: https://fundus.example.com # the issuer of product JWTs
      url: https://fundus.example.com # optional: where the JWKS and API are reached, if not at baseUrl; must answer as the base host
      clientSecret: "${env:MCP_GATEWAY_PLATFORM_SECRET}"
    database:
      url: "${env:MCP_GATEWAY_DATABASE_URL}" # application role, no BYPASSRLS
      poolSize: 10
    valkey:
      url: "${env:MCP_GATEWAY_VALKEY_URL}" # shared by every replica
    logLevel: info
    http:
      validateResponses: false
      trustedProxies: []
    durations:
      readinessTimeout: 2s
      idempotencyRetention: 24h
    telemetry: {} # otlp and prometheus, see @funduslabs/server
    upstream: # requests to upstream MCP servers (ADR 0002 §6, §7; ADR 0005)
      allowHttp: false # http upstream URLs; https only otherwise
      allowLoopback: false # development and tests only
      timeout: 60s # per upstream request; a server may get up to maxTimeout
      maxTimeout: 60s
      responseSizeLimit: 10485760 # bytes, received and decoded
      maxResponseSizeLimit: 10485760
      protectedHosts: [] # e.g. SpiceDB; database, Valkey and the platform are always protected
      addressRefresh: 1m # protected hosts are resolved again this often
      nat64Prefixes: [] # network-specific NAT64 /96 prefixes, checked as the IPv4 they carry
```

Upstream requests never reach link-local addresses with the cloud metadata
endpoints, loopback or the unspecified addresses, nor the gateway's own
database, Valkey, platform and `protectedHosts`; every address is checked
on the connection that dials it (`@funduslabs/server`'s address guard).
Private networks are reachable: restricting them is the job of the
installation's firewalls.

The platform serves its JWKS only on its base host and its tenant hosts, so
`platform.url` must reach it under the name of `baseUrl` (for example
through split-horizon DNS inside the cluster); an address such as
`http://platform:3000` gets `404` from the platform, and every
authenticated request answers `503`.

`@funduslabs/config` reads only top-level sections, so the service reads
`products` and validates its own key; the secret references of other
products under `products` must therefore resolve in the gateway's
environment as well.

## Running and testing

```bash
pnpm build             # Nitro build into .output/
pnpm start             # node .output/server/index.mjs; PORT (default 3000), FUNDUS_CONFIG
pnpm openapi:export    # after pnpm build: writes openapi/v1.json
pnpm openapi:check     # export, then fail on a diff
pnpm test:features     # Cucumber against the built service (needs Docker)
```

The features are black-box (ADR G-0013 §3): PostgreSQL and Valkey run in
containers, the service runs as a real process from `.output/` with a test
configuration, and the platform is the fake platform of
`@funduslabs/testing` with its own SpiceDB. Scenarios call the service
through the fake platform's proxy (`"alice" calls GET "/v1/me" on
"mcp-gateway"`) or directly with a product JWT it mints. Steps never import
`src/`. After the run, the API coverage gate fails unless every documented
status of every operation was answered, and `c8` reports the line coverage
of the service processes in `coverage/lines/`.
