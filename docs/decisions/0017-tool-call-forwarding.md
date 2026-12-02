# 0017: Forwarding `tools/call` to the upstream server

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0002](./0002-mcp-proxy-design.md) §2.6, §2.7, §2.8, §4.4,
  §6, §7, §9, [ADR 0005](./0005-upstream-client-package-and-address-guard.md),
  [ADR 0012](./0012-virtual-servers.md) §4,
  [ADR 0013](./0013-tool-definition-pinning.md) §2.5,
  [ADR 0015](./0015-mcp-endpoint.md),
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §7.2
- Amends: [ADR 0015](./0015-mcp-endpoint.md) §2.4 (a forwarded call is
  always an event stream), [ADR 0002](./0002-mcp-proxy-design.md) §9 (how an
  upstream JSON-RPC error is passed through)
- Amended by: [ADR 0020](./0020-call-path-authorisation.md) (§1–§4: one evaluation of `gateway#admitted`, `tool#admit` and `tool#call` before the tool's state is told; the decision handed to the audit; the catalog link)
- Amended by: [ADR 0025](./0025-oauth-per-person-connections.md) (§2.3: an `oauth_per_person` server is called with the person's token)

## Context

FUN-75 builds the data path of the gateway: `tools/call` on
`/mcp/{virtualServer}` is forwarded through the upstream client of ADR 0005
to the tool's server, and the result goes back through the platform proxy.
Authorisation (FUN-76), credentials (FUN-77) and the audit record with its
event (FUN-78) plug into this path in their own work. ADR 0002 decides the
protocol rules; the forwarding needed a few decisions of its own:

- The platform proxy ends a request whose response headers do not arrive
  within `durations.proxyTimeout` (30 seconds) and a stream that stays
  silent for `durations.proxyIdleTimeout` (1 minute). An upstream call may
  take up to the call timeout (60 seconds by default).
- ADR 0015 §2.4 answers a single response as JSON unless the client
  weights event streams higher; a forwarded call cannot know in advance
  whether it will be quick.
- MCP requires every JSON-RPC error of the endpoint to carry
  `data.reason` (ADR 0015 §1.3); ADR 0002 §9 passes upstream errors through
  unchanged.

## Decision

### 1. Resolution and availability

1. The exposed name is looked up among the virtual server's selected tools
   (the stored mapping, ADR 0002 §3.4), never split at `__`. A name that is
   not selected is `-32602` `unknown_tool`.
2. The tool and its server are read in PostgreSQL in the caller's tenant,
   in this order of precedence: a tool its server no longer lists, or that
   moved to another server, is `-32602` `tool_unavailable` (ADR 0012 §4); a
   blocked server is `-31003` `stopped` (no reason, no name); a server that
   is not `approved` or a tool without an approved, pinned definition is
   `-31002` `awaiting_approval`; a server whose last full listing is older
   than two `definitionChecks.interval` is `-31005` `server_unchecked`
   (ADR 0002 §4.4). None of these reaches the upstream server.

### 2. The call path

Each step can end the call; the order is fixed:

1. **Authorisation** (`authorizeToolCall`): `tool#admit` enforced,
   uncached and fully consistent; without it the call is `-31001`
   `permission_missing` naming `mcp_gateway/tool#call`. Evaluating
   `tool#call` for the audit in observe mode and the catalog link of ADR
   0002 §9 follow with FUN-76.
2. **`Mcp-Param-*` headers and arguments** against the pinned input
   schema (section 3).
3. **Credential** (`credentialHeadersOf`): the target system's credential
   as upstream headers. A server with credential mode `none` gets none;
   `secret_reference` and `dynamic_secret` get their resolved secret
   reference (ADR 0019 §8, `-31004` `credential_unavailable` when it is
   missing or does not resolve); `oauth_per_person` is refused with
   `-31004` `connection_missing` until FUN-82.
4. **Forward** through `application.upstream.callTool`: the upstream name,
   the arguments, the `Mcp-Param-*` headers, the client's progress token,
   a child of the request's trace (`traceparent`), the server's limits and
   the tenant as connection scope. No client header is forwarded. The
   limits are the operator's defaults (`upstream.timeout`,
   `upstream.responseSizeLimit`): servers have no limits of their own yet;
   the per-server values of ADR 0002 §7.1 are pending. The
   gateway declares no client capabilities upstream, since it relays no
   input requests yet.
5. **Audit record and event** (`recordToolCall`): called with the outcome
   the client gets, or without one when the client went away. Writes
   nothing until FUN-78; `callMcp` keeps `x-fundus-events: []` until then.

The exposed name is resolved, with the tool and its server, in one query
of the caller's tenant, at admission and again before the outcome is
passed on: a tool no longer selected under its name, no longer `approved`
with the same pinned hash and approval time, of a server no longer
`approved`, or reached at another URL (a new URL withdraws the approval,
ADR 0009 §4, and approving it again must not release an answer of the old
one) loses the outcome, result or upstream error alike (`-32602`, `-31002`
or `-31003`, ADR 0013 §2.5). An upstream
`input_required` result ends the call with `-31007` `input_refused` until
multi-round-trip requests are built (ADR 0002 §5).

### 3. Argument and header checks

1. Arguments are validated against the pinned `inputSchema` with Ajv
   (JSON Schema 2020-12 dialect, a runtime dependency of the service,
   justified below), in a pool of two worker threads, so no pinned schema
   can hold the event loop: a validation (compilation included) that takes
   longer than one second, a backtracking `pattern` or `uniqueItems` over a
   large array for example, ends its worker, which is replaced, and the
   call is `-32602` `arguments_unchecked`. A failure is `-32602` `invalid_arguments` with the
   failing paths as JSON pointers in `data.paths` (a missing or unexpected
   member is named itself), at most 20.
2. Pinned schemas are untrusted: no `$ref` is ever loaded, so a reference
   outside the schema fails to compile; an asynchronous schema (`$async`)
   is refused; only own properties count; patterns keep their ECMAScript
   meaning; unknown keywords and formats are annotations. A schema that
   cannot be compiled or is asynchronous admits no call: `-32603`
   `input_schema_unusable`, asking for a review by an administrator. A
   schema is compiled once per pinned hash and worker, in a compiler of
   its own, and each worker keeps at most 1000.
3. Validation is always on. The per-server switch ADR 0002 §7.4 allows
   holders of `mcp_gateway.manage_servers` is not built yet; it needs a
   server setting and `mcp_gateway.server_updated` (§7.5).
4. `Mcp-Param-*` headers follow MCP 2026-07-28: an `x-mcp-header`
   annotation sits on a property reached from the root through `properties`
   keys only (nested ones included) and of type `string`, `integer` or
   `boolean`. An argument with a value (not `null`) must be repeated by its
   header: a string as it is, an integer in decimal and compared as a
   number (`5.0` is `5`), a boolean as `true` or `false`; upstream the
   gateway sends the canonical text. A missing or differing header, one for
   an absent argument, or one for no annotation is `400` `-32020` naming
   the header. The check always runs. A definition whose annotations break
   these rules (no header name, repeated in another case, outside a
   `properties` chain, another type) admits no call (`-32603`
   `input_schema_unusable`); refusing it at approval is pinning work. Only
   schema-valued keywords are searched for annotations, never instance data
   such as `examples` or `const`, and header names are kept in dictionaries
   without a prototype.

### 4. Streaming and errors

1. **A forwarded call is always an event stream** (amends ADR 0015
   §2.4). It opens at once with a comment, so the platform proxy sees the
   response begin within its header timeout whatever the client's
   `Accept` weights; it carries a `: keep-alive` comment every
   `mcp.streamHeartbeat` (15 seconds by default, below the proxy's idle
   timeout), then the relayed `notifications/progress` for the client's
   token, and last the response. Refusals before the forward keep the
   negotiated format of ADR 0015 §2.4.
2. **Cancellation.** When the client goes away, the platform proxy closes
   the request to the gateway; the closed stream (or the request's abort
   signal) aborts the upstream request, which closes its connection
   (ADR 0002 §2.8). Nothing more is written.
3. **Upstream failures** are JSON-RPC errors of the stream, with the
   upstream client's code as `data.reason`: an answer above the size limit
   `-31006`, a `401` of the target system `-31004`, a timeout `-31005`
   naming the timeout, and anything else (unreachable, HTTP error,
   malformed answer, refused redirect or address) `-31005`. Messages never
   repeat what the upstream server sent.
4. **Upstream JSON-RPC errors** keep their code and message;
   `data.reason` is `upstream_error` like every error of the endpoint, and
   the server's own `data` is not passed on, since it may hold diagnostics
   of the target system (amends ADR 0002 §9's "unchanged"). An upstream
   `-32021` (a client capability the gateway does not declare upstream) is
   an input request the gateway does not relay: `-31007`. Tool results,
   `isError: true` included, pass through unchanged, with
   `resultType: "complete"` added when the server left it out; a result
   whose `content` is missing or holds a block that is not one of the
   protocol's types with its required members, or of an unknown
   `resultType`, is `-31005` `upstream_protocol_error`.
5. An unexpected failure while streaming, serialising the answer
   included, is logged and answered with `-32603` as the stream's last
   message.

## Consequences

- Clients can call every available tool of a virtual server; long calls
  are not cut short by the platform proxy, and a cancelled client stops the
  upstream work.
- The call path has one seam per later step, so FUN-76, FUN-77 and FUN-78
  replace a function each without changing the order.
- Until FUN-78, calls are not audited.
- A JSON client that weights JSON higher gets an event stream for every
  forwarded call; MCP requires every client to accept both.
- New setting `mcp.streamHeartbeat`; new runtime dependency `ajv`, traced
  into the build output for the validator's worker threads.
- Decisions taken as the more restrictive option and open to revision:
  argument validation always on; servers that need a credential refused
  until credentials exist; `input_required` refused; invalid `x-mcp-header`
  annotations admit no call; schemas with remote references or `$async`
  admit no call; a validation is cut off after one second; the upstream
  server's error `data` is not passed on.

## Alternatives considered

- **JSON for quick calls, a stream only once progress arrives:** the
  response would have to wait for the first progress or the result, which
  is exactly what the proxy's header timeout cuts off.
- **Writing upstream JSON-RPC errors truly unchanged:** they would lack
  `data.reason`, which ADR 0015 promises for every error, and an upstream
  `data` could pose as one of the gateway's reasons.
- **A linear-time regular expression engine (RE2) instead of workers:**
  it fixes backtracking patterns only, not other expensive keywords, its
  WebAssembly binding leaks memory on Node 24, and its `\s` differs from
  the ECMAScript patterns schemas are written for.
- **A JSON Schema validator in `@funduslabs/*`:** no other product
  validates untrusted JSON Schemas yet; Ajv is the de facto standard, and
  the wrapper is a few lines. It moves to `fundusstack` when a second
  product needs it.
- **Re-checking the tool's status while the upstream request runs:** it
  would close the request as soon as the tool changes, but needs polling
  per call; ADR 0013 §2.5 only requires that the result is not passed on.
