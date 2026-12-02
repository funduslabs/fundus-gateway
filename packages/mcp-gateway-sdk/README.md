# @funduslabs/mcp-gateway-sdk

The client of the Fundus MCP Gateway API, for the gateway's console and for
automation ([ADR G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §11,
[G-0013](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0013-code-first-services.md) §1.6):
hand-written and domain-shaped, on types generated with `openapi-typescript`
from the service's OpenAPI snapshot
([`apps/service-mcp-gateway/openapi/v1.json`](../../apps/service-mcp-gateway/openapi/v1.json)),
requests made with `openapi-fetch`. Errors are `FundusError`s. It follows
`@funduslabs/platform-sdk`.

| Export                              | Purpose                                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `createMcpGatewayClient`            | `createMcpGatewayClient({ tenantUrl, transport, fetch? })` → `{ me, … }`                  |
| `moduleFetch`                       | Transport of the console in the browser: `moduleFetch(usePlatform().fetch)`               |
| `bearerToken`                       | Transport of automation: a personal access token or service account token of the platform |
| `GatewayTransport`                  | What `transport` takes: a `ModuleFetchTransport` or a `BearerTokenTransport`              |
| `paths`, `components`, `operations` | The generated OpenAPI types                                                               |
| `Caller`, …                         | Domain types of the resources: the `id` and the attributes, flat                          |
| `ListOperations`, `GatewayPage`, …  | Input and result types of lists                                                           |

The sub-path `@funduslabs/mcp-gateway-sdk/react` holds the TanStack Query
hooks (see [React hooks](#react-hooks)).

## Transports

Every request goes to the tenant origin, `<tenantUrl>/api/mcp-gateway/v1/…`.
The platform proxy authenticates the caller's credential, checks
`mcp_gateway.use` and forwards the request with a product JWT
(`docs/api.md` §1); the gateway never sees the caller's own credential. The
transport is chosen when the client is created (G-0012 §11.3).

```ts
import { bearerToken, createMcpGatewayClient, moduleFetch } from "@funduslabs/mcp-gateway-sdk";

// The console module in the browser: the platform's fetch carries the session.
const gateway = createMcpGatewayClient({
  tenantUrl: location.origin,
  transport: moduleFetch(platform.fetch),
});

// Automation: a personal access token or a service account token.
const gateway = createMcpGatewayClient({
  tenantUrl: "https://acme.example.com",
  transport: bearerToken(process.env.FUNDUS_TOKEN ?? ""),
});
```

- **Module in the browser:** `moduleFetch(usePlatform().fetch)` (the same
  function as in `@funduslabs/platform-sdk`) sends the requests through the
  platform's `fetch`, which carries the session; the module never sees a
  token (ADR G-0011). `tenantUrl` must be the origin the page runs on;
  another origin is refused when the client is created.
- **Bearer token:** sent as `Authorization: Bearer` with every request,
  never with the browser's cookies (`credentials: "omit"`), so in a page
  the token, not a session of the same origin, decides who calls.
  `bearerToken(() => token)` reads a token that changes before every
  request. A token is sent over HTTPS only, or over HTTP to `localhost`,
  `127.0.0.1` and `[::1]` for local development; a token that is empty or
  holds whitespace or control characters is refused before anything is sent.
- **Always:** `tenantUrl` is an origin without path, query or user info.
  Every request must go to it, and redirects are not followed, so neither a
  token nor a request body ever leaves the tenant origin.

## Resources

The baseline holds one resource. Each feature that adds operations to the
service adds its resource here in the same pull request (`docs/api.md` §4).

| Call       | Operation                                                                  |
| ---------- | -------------------------------------------------------------------------- |
| `me.get()` | `GET /v1/me`: the caller as the gateway sees it (`id`, tenant, acting app) |

Reads take `{ signal }` to abort the request. Every attribute of the
caller is checked; an answer without them is a malformed answer.

Lists are read the same way in every resource, as in the platform SDK:
`list(input?)` is an async iterable over every page, `page(input?)` reads
one page and returns `{ items, after }`, the `after` to pass for the next
one. `input` is `{ filter?, sort?, pageSize? }`: `filter` holds the API's
`filter[…]` parameters by name, list values match any of them, `null` is
written as `null`, `search` is a string. An empty filter list or a value
that is blank or holds a comma is refused (`bad_request`) before anything
is sent. A next link without exactly one cursor, or a cursor the gateway
already gave, is a malformed answer (`internal`, `502`).

## Errors

A JSON:API error document, of the gateway or of the platform proxy in front
of it, becomes `FundusError` with the `code` and `detail` of its first
error and the HTTP status; `details.errors` holds every error in the shape
`@funduslabs/server` writes, `details.retryAfter` the seconds of
`Retry-After`. An error answer without a document gets its code from the
status (`401` `unauthenticated`, `404` `not_found`, …). In the browser the
platform's `fetch` throws error answers as `FundusError` itself; they pass
through unchanged (`usePlatform().fetch` keeps no `Retry-After` yet, so
`details.retryAfter` is missing there). A gateway that cannot be reached or answers with a
redirect is `unavailable` (`503`); a success answer that is not the
documented body is `internal` (`502`).

## Types

`src/openapi/v1.ts` is generated, never edited:
`pnpm --filter @funduslabs/mcp-gateway-sdk openapi:export` regenerates it
from the snapshot, and `pnpm openapi:check` (in CI) fails when it differs
from the committed file. The operations of `/health/*`, `/version` and
`/fundus-manifest.json` are on the internal service address, not on the
tenant origin, so the client has no resource for them.

## React hooks

`@funduslabs/mcp-gateway-sdk/react` wraps the resources in TanStack Query
hooks. `react` and `@tanstack/react-query` are optional peer dependencies,
shared singletons of the platform (ADR G-0011).

```tsx
import { createMcpGatewayClient, moduleFetch } from "@funduslabs/mcp-gateway-sdk";
import { McpGatewayClientProvider, useMe } from "@funduslabs/mcp-gateway-sdk/react";

const client = createMcpGatewayClient({ tenantUrl: location.origin, transport: moduleFetch(platform.fetch) });

<McpGatewayClientProvider client={client} tenantId={platform.tenant.id} principalId={platform.principal.id}>
  <Whoami />
</McpGatewayClientProvider>;

function Whoami() {
  const me = useMe();
  return me.data?.principalType ?? null;
}
```

| Hook                                                                    | Reads                                       |
| ----------------------------------------------------------------------- | ------------------------------------------- |
| `useMe`                                                                 | The caller                                  |
| `McpGatewayClientProvider`, `useMcpGatewayClient`, `mcpGatewayQueryKey` | Client and tenant for the hooks, query keys |

Every query key starts with `["fundus-mcp-gateway", tenantId, principalId]`:
answers depend on the principal's permissions, so cached answers never
cross tenants or principals. When the session changes, pass the new
principal (and remove the old principal's queries,
`queryClient.removeQueries({ queryKey: mcpGatewayQueryKey(oldScope) })`).
`useMe` fails with `unauthenticated` when the gateway answers for another
principal or tenant than the provider's (the session changed while the
request ran), so that answer never enters the cache under the old key.
Queries pass TanStack's `signal`, so a cancelled query aborts its request.
Errors are the `FundusError`s of the client.
