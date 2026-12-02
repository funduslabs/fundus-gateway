# 0016: `tools/list` of a virtual server

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §3,
  [ADR 0002](./0002-mcp-proxy-design.md) §2.5, §2.6, §3, §4,
  [ADR 0012](./0012-virtual-servers.md) §4, §5,
  [ADR 0013](./0013-tool-definition-pinning.md) §2, §4,
  [ADR 0015](./0015-mcp-endpoint.md) §3.8, §3.9
- Amended by: [ADR 0020](./0020-call-path-authorisation.md) (§5: `gateway#admitted` is asked in the list's one evaluation)

## Context

FUN-74 adds `tools/list` to the MCP endpoint: one list of the tools a
virtual server selects from several upstream servers. The ticket leaves
open, "as ADR 0002 decides", where the definitions come from, how
pagination and the cache hints of MCP 2026-07-28 apply, and how a failing
upstream server is reported. It also asks for upstream lists fetched in
parallel and for latency measured per upstream. ADR 0002 §4.2 and ADR 0013
§2 already say that tools are served from the pinned catalog in
PostgreSQL, never from a live upstream list; §4.4 says what happens when a
server's definitions cannot be checked. The ticket leaves filtering by
permission to the authorisation work (FUN-76), but ADR 0001 §3 and ADR
0002 §2.5 require `tool#admit` for `tools/list`.

## Decision

1. **Served from the pins.** `tools/list` reads the virtual server's
   selected tools in one query of the caller's tenant and lists each one
   that is still stored with the server it was selected from, whose
   status is `approved` (so its listed definition is the pinned one, a
   check constraint holds this) and whose server is `approved`. It sends
   the pinned definition as approved, every member kept except the cache
   hints of the upstream list (`ttlMs`, `cacheScope`), with `name`
   replaced by the stored exposed name (ADR 0002 §3.4). No upstream server
   is asked during the request. A tool whose changed definition awaits
   approval (`changed`), a new or rejected one, a tool of a blocked,
   rejected or removed server and a tool its server no longer lists are
   left out without a note: the console and the catalog show why.
2. **Only admitted tools.** Of those, only the tools the caller is
   admitted to (`tool#admit`, ADR 0001 §3) are listed, asked of SpiceDB
   through the platform's authorisation API with the caller's token, fully
   consistent and uncached (ADR 0002 §4.1), in evaluations of at most 500
   checks. A tool the caller may not use is left out without a note; the
   catalog says why. This was planned for FUN-76 and is built here as the
   more restrictive option, so no person sees schemas of tools they have
   no grant for; FUN-76 adds the checks of `tools/call` and the audit.
3. **Detecting changes stays with the definition checks.** The ticket's
   "fresh upstream list that matches the pinned hashes" is the periodic
   check of ADR 0013 §4: it fetches every server's list in full, side by
   side (`definitionChecks.batchSize` per replica), and starts the
   re-approval of each changed tool. A changed upstream definition
   therefore never reaches a client. Until its change is detected the
   client sees the pinned definition: at most two check intervals after
   the last successful check (ADR 0002 §4.4), after which the server's
   tools leave the list.
4. **A server that does not answer.** A server whose last successful
   definition check is older than two check intervals, or that has none,
   cannot vouch for its definitions (ADR 0002 §4.4): its tools are left
   out, and the server is named in the result's
   `_meta["io.github.funduslabs/unavailableServers"]` as
   `{ prefix, name, reason: "server_unavailable" }`, once per server and
   only when there is one, on every page. The rest of the list is served;
   one failing server never fails the list. The key follows the
   reverse-DNS form MCP asks of `_meta` keys outside
   `io.modelcontextprotocol/`, with the project's GitHub organisation, as
   no domain of the project is fixed. The prefix and name are those the
   catalog already shows to every person of the tenant.
5. **Pages by size.** Tools are ordered by exposed name (code unit
   order). A page holds pinned definitions of at most 1 MiB
   (`toolsPageBytes`, counted on the stored definitions, without the
   envelope), and at least one tool however large, so the bound is soft
   for a single definition above 1 MiB. The definitions are read only for
   the page, in a second read that again requires the selection, both
   approvals and a recent check, so nothing that stopped qualifying since
   the first read is sent. When more tools follow, `nextCursor` is an
   opaque Base64url token naming the page's last tool, one the caller is
   admitted to, never a withheld one. It carries no secret: a made-up one only skips tools the caller
   may see. A cursor the gateway could not have written is a `200`
   JSON-RPC error `-32602` with `reason` `invalid_cursor`, as the
   protocol advises.
6. **Cache hints.** The result is `cacheScope: "private"` (filtered per
   caller, ADR 0002 §4.5). Its `ttlMs` is at most 60 seconds, at most the
   check interval and at most the time the last successful check of each
   listed tool's server still vouches for it, measured in the second read, so a client never keeps a
   tool past the moment the gateway would withhold it.
7. **Latency per upstream.** Every list a definition check fetches is
   timed into the histogram `mcp_gateway.upstream.duration` (seconds) of
   the service's meter, by `mcp.method.name`, `mcp_gateway.server.id` and,
   on failure, `error.type` (the upstream client's error code). It times
   the whole operation, every page of a list included, so it does not
   take the name `mcp.client.operation.duration`, which times one
   request. The servers of an installation are few enough to be an
   attribute. `measureUpstream` in `src/shared/upstream/` is the hook;
   `tools/call` uses it for its upstream requests. The request itself is
   measured by the request duration of `@funduslabs/server`.
8. **`server/discover`** announces `tools` from now on, while one of the
   virtual server's tools is available (ADR 0015 §3.8).

## Consequences

- `tools/list` costs two PostgreSQL queries and one authorisation
  evaluation per 500 tools, and no upstream round trip; a slow or failed
  upstream server affects the list only through its checks.
- A client may get an empty list while `server/discover` announced tools:
  every available tool can be withheld (changed, not admitted, or its
  server not checked). The list is still valid, and its `ttlMs` bounds how
  long the client keeps it.
- The `_meta` key and the shape of its entries are part of the endpoint's
  contract; clients that do not know it ignore it.
- Follow-up: the upstream client checks only that `inputSchema` is an
  object; validating the other members of a listed tool against the MCP
  `Tool` schema belongs to discovery and the checks (ADR 0008, ADR 0013),
  not to the list.
- Decisions taken as the more restrictive option and open to revision:
  `tool#admit` already filters the list; no live upstream list at request
  time; tools of a server with no recent check are left out; pages of at
  most 1 MiB.

## Alternatives considered

- **Fetching every upstream list in parallel on each `tools/list` and
  serving only definitions matching their pins** (the ticket's other
  option): a slow upstream server would slow every list, every request
  would need the upstream credentials and would load the target systems,
  and ADR 0002 §4.2 and ADR 0013 already rule out live lists. A mismatch
  would still have to wait for the check to open a re-approval.
- **Leaving permission filtering to FUN-76:** every admitted person would
  see the schemas of every tool in the meantime.
- **Serving the pinned definition of a `changed` tool:** the definition
  was approved, but the server behind it no longer serves it; a call
  would run against the changed tool (ADR 0013 §5).
- **Failing the whole list when one server cannot be checked:** one
  vendor server would take every tool of the virtual server away.
- **One page with every tool:** 500 tools with schemas of up to 256 KB
  each would make an answer no client should have to hold.
- **Sealed cursors:** a cursor of the tools list names nothing the
  caller may not see, so sealing would only add a key to manage.
