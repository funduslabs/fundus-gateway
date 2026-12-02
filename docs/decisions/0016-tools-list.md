# 0016: `tools/list` of a virtual server

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0002](./0002-mcp-proxy-design.md) §2.5, §2.6, §3, §4,
  [ADR 0012](./0012-virtual-servers.md) §4, §5,
  [ADR 0013](./0013-tool-definition-pinning.md) §2, §4,
  [ADR 0015](./0015-mcp-endpoint.md) §3.8, §3.9

## Context

FUN-74 adds `tools/list` to the MCP endpoint: one list of the tools a
virtual server selects from several upstream servers. The ticket leaves
open, "as ADR 0002 decides", where the definitions come from, how
pagination and the cache hints of MCP 2026-07-28 apply, and how a failing
upstream server is reported. It also asks for upstream lists fetched in
parallel and for latency measured per upstream. ADR 0002 §4.2 and ADR 0013
§2 already say that tools are served from the pinned catalog in
PostgreSQL, never from a live upstream list; §4.4 says what happens when a
server's definitions cannot be checked. Filtering by permission
(`tool#admit`) is the work of the authorisation in the call path (FUN-76).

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
2. **Detecting changes stays with the definition checks.** The ticket's
   "fresh upstream list that matches the pinned hashes" is the periodic
   check of ADR 0013 §4: it fetches every server's list in full, side by
   side (`definitionChecks.batchSize` per replica), and starts the
   re-approval of each changed tool. A changed upstream definition
   therefore never reaches a client; between a change and its check the
   client still sees the pinned definition, at most one check interval.
3. **A server that does not answer.** A server whose last successful
   definition check is older than two check intervals, or that has none,
   cannot vouch for its definitions (ADR 0002 §4.4): its tools are left
   out, and the server is named in the result's
   `_meta["io.github.funduslabs/unavailableServers"]` as
   `{ prefix, name, reason: "server_unavailable" }`, once per server and
   only when there is one. The rest of the list is served; one failing
   server never fails the list. The key follows the reverse-DNS form MCP
   asks of `_meta` keys outside `io.modelcontextprotocol/`, with the
   project's GitHub organisation, as no domain of the project is fixed.
   The prefix and name are those the catalog already shows to every
   person of the tenant.
4. **One page.** A virtual server selects at most 500 tools, so one page
   holds them all, ordered by exposed name, and no `nextCursor` is sent.
   A request with a `cursor` names a page the gateway never issued: a
   `200` JSON-RPC error `-32602` with `reason` `invalid_cursor`, as the
   protocol advises for an invalid cursor.
5. **Cache hints.** The result is `cacheScope: "private"` (ADR 0002 §4.5:
   it will be filtered per caller) with the `ttlMs` of `server/discover`:
   60 seconds, at most the check interval.
6. **Latency per upstream.** Every list a definition check fetches is
   timed into the histogram `mcp.client.operation.duration` (seconds, the
   OpenTelemetry semantic convention for MCP clients) of the service's
   meter, by `mcp.method.name`, `mcp_gateway.server.id` and, on failure,
   `error.type` (the upstream client's error code). `measureUpstream` in
   `src/shared/upstream/` is the hook; `tools/call` uses it for its
   upstream requests. The request itself is measured by the request
   duration of `@funduslabs/server`.
7. **`server/discover`** announces `tools` from now on, while one of the
   virtual server's tools is available (ADR 0015 §3.8).

## Consequences

- `tools/list` costs one PostgreSQL query and no upstream round trip, and
  is the same for every replica; a slow or failed upstream server affects
  the list only through its checks.
- A client may get an empty list while `server/discover` announced tools:
  every available tool can be withheld (changed, or its server not
  checked). The list is still valid, and its `ttlMs` bounds how long the
  client keeps it.
- Until FUN-76, every person admitted to the gateway sees every listed
  tool; `tools/call` still decides per tool.
- The `_meta` key and the shape of its entries are part of the endpoint's
  contract; clients that do not know it ignore it.
- Decisions taken as the more restrictive option and open to revision:
  no live upstream list at request time; a cursor is always refused;
  tools of a server with no recent check are left out.

## Alternatives considered

- **Fetching every upstream list in parallel on each `tools/list` and
  serving only definitions matching their pins** (the ticket's other
  option): a slow upstream server would slow every list, every request
  would need the upstream credentials and would load the target systems,
  and ADR 0002 §4.2 and ADR 0013 already rule out live lists. A mismatch
  would still have to wait for the check to open a re-approval.
- **Serving the pinned definition of a `changed` tool:** the definition
  was approved, but the server behind it no longer serves it; a call
  would run against the changed tool (ADR 0013 §5).
- **Failing the whole list when one server cannot be checked:** one
  vendor server would take every tool of the virtual server away.
- **Pages of a fixed size with sealed cursors:** needed only above the
  500 tools a virtual server can hold.
