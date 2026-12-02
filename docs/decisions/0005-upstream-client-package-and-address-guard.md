# 0005: Upstream client package and address guard

- Status: accepted
- Date: 2026-12-02
- Builds on: [G-0013](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0013-code-first-services.md) §3.1, §3.9,
  [ADR 0002](./0002-mcp-proxy-design.md) §4, §6, §7
- Amended by: [ADR 0015](./0015-mcp-endpoint.md) (the endpoint's codes are `-31005` and `-31006`)
- Amends: [ADR 0002](./0002-mcp-proxy-design.md) §6.4 (where the address check lives)

## Context

Tool discovery at registration (FUN-68), change detection for pinned
definitions (FUN-72) and forwarding of `tools/call` (FUN-75) share one
client for upstream MCP servers (FUN-64). ADR 0002 fixes its protocol rules.
Three questions were left open:

- G-0013 §3.1 allows no unit tests in a service; a client inside
  `service-mcp-gateway` could only be proven through an operation that uses
  it, and the first one (FUN-68) needs the data layer that is not built yet.
- ADR 0002 §6.4 names `isForbiddenAddress` of `events-server` as the starting
  point of the address check. That function refuses every private network,
  which is right for webhooks and wrong for a gateway whose job is to reach
  internal systems.
- FUN-64 asks for `tools/list` caching by `ttlMs`, while ADR 0002 §4.2 and
  §4.3 serve tools from the pinned catalog and have every check fetch a fresh
  list.

## Decision

1. **The client is an internal library package**,
   `packages/mcp-gateway-upstream` (`@funduslabs/mcp-gateway-upstream`,
   private, not published), next to the planned `mcp-gateway-domain`. As a
   library it is tested with Vitest through its public exports (G-0013
   §3.9) against a real HTTP server, today; the service's Cucumber features
   prove it end to end once an operation uses it (FUN-68). It holds only
   MCP-specific code.
2. **The stub MCP server is part of that package**, exported as
   `@funduslabs/mcp-gateway-upstream/testing`, so the package's tests and the
   service's features (which never import `src/`) use the same stub instead
   of two copies.
3. **The address check, the checked connection and its refresh live in
   `@funduslabs/server`** (`createAddressGuard`, `createProtectedAddressGuard`,
   `alwaysForbiddenNetworks`, `resolveHostAddresses`), not in `events-server`
   and not in the gateway. Always refused: link-local with the cloud
   metadata endpoints, loopback, `0.0.0.0/8` and `::`; IPv4 written as IPv6
   (mapped, IPv4-compatible, the NAT64 well-known prefix and the
   installation's `upstream.nat64Prefixes`) counts as IPv4. The gateway
   adds the addresses of its database and Valkey (the hosts their drivers
   connect to, from the parsed options, so `host` parameters and `PGHOST`
   count), the platform where it
   reaches its API (`platform.url`, else `platform.baseUrl`) and
   `upstream.protectedHosts`.
4. **Protected hosts are resolved at start and every `addressRefresh`**
   (1 minute), one resolution at a time; requests use the last complete
   snapshot. A host that fails to resolve keeps its last known addresses;
   until every protected host has been resolved once, upstream requests fail
   with `upstream_guard_unavailable` instead of going out unchecked, and the
   wait counts against the request's timeout. The guard is asked again
   before every redirect hop. A change creates a new guard; the client then
   drops its pooled connections at once and closes connections still
   resolving or reaching an address the new guard refuses. A protected host
   known by its NAT64 address is refused over IPv4 as well.
5. **Connections are pooled per connection scope** (the tenant): a
   connection is never reused for another tenant's request, so a
   connection-affine proxy in front of an upstream server cannot carry one
   tenant's state into another's.
6. **No cache for `tools/list`.** ADR 0002 §4 wins over the ticket: the
   client always fetches every page afresh, and all pages of one list
   count against one response size limit. The page cache of
   `resources/list` (ADR 0002 §4.6) comes with the resources work.
7. **Configuration**, `products.mcp-gateway.upstream`: `allowHttp` and
   `allowLoopback` (both off), `timeout` 60 s and `responseSizeLimit` 10 MB,
   whose maxima `maxTimeout` and `maxResponseSizeLimit` default to the same
   values, so a server can only be given more when the operator allows it.
   `allowLoopback` exists for development and tests, where every party runs
   on one host; it also allows the gateway's own infrastructure on loopback.
8. **Failures are `FundusError`s with `upstream_*` codes**; the MCP endpoint
   maps them to JSON-RPC codes (`-31005`, `-31006`, ADR 0002 §9). A `tools/list`
   of more than 100 pages, a repeated cursor or a tool listed twice is a
   protocol error. Details never hold upstream-controlled text (error
   messages, tool names, encodings), which may repeat a rejected credential;
   the Protected Resource Metadata URL of a `401` is handed over beside the
   error (`resourceMetadataOf`), not in its details.

## Consequences

- The client is covered by tests now, and FUN-68, FUN-72 and FUN-75 use it
  from the application context (`application.upstream`).
- Other products and the webhook delivery can use the same guard; moving
  `postWebhook` and the OAuth checks of `@funduslabs/secrets` onto it is a
  follow-up in `fundusstack`.
- `Mcp-Param-*` values are supplied by the caller; deriving them from the
  pinned input schema (`x-mcp-header`) and refusing invalid annotations at
  approval belong to the forwarding and pinning work (FUN-75, FUN-72).
- Decisions taken as the more restrictive option and open to revision:
  maxima equal to the defaults, the platform's address protected even when
  it is the public `baseUrl`, all of `0.0.0.0/8` refused, calls refused while
  a protected host was never resolved, at most 100 pages per list.

## Alternatives considered

- **The client in `service-mcp-gateway`, proven only by FUN-68:** follows
  the ticket's wording, but would put untested code on `main` until the data
  layer and the registration exist, against G-0013 §3.
- **Extending `isForbiddenAddress` with an allow-list of private networks:**
  a configurable allow-list is what ADR 0002 rejected; a small fixed block
  list plus the installation's own hosts needs no configuration.
- **Blocking protected hosts by address and port:** would let a test reach a
  stub next to the database on loopback, but in production it would leave
  every other port of the database host open.
