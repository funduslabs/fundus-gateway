# @fundusstack/mcp-gateway-upstream

Internal package (not published) of the MCP Gateway: the client for
upstream MCP servers, MCP 2026-07-28 over Streamable HTTP to remote
servers, with a fallback to the legacy versions 2025-03-26 to 2025-11-25.
The service creates it at start (`application.upstream`).
`src/` holds `services/`, `constants/`, `interfaces/` and `schemas/`;
`pnpm build` bundles it with tsdown into `dist/`.

| Export                     | Purpose                                                                                                                     |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `createUpstreamClient`     | `IUpstreamClient`: `listTools` (every page, fresh), `callTool` (one round, JSON or event stream), `close`                   |
| `resourceMetadataOf`       | The Protected Resource Metadata URL of an `upstream_unauthorized` error (kept out of its details: upstream-controlled)      |
| `upstreamError`            | An `IUpstreamError` with the status of its code, for a `send` that maps its own failures                                    |
| `UPSTREAM_ERROR_CODES`     | Codes of the `IUpstreamError`s the client fails with (`upstream_timed_out`, `upstream_response_too_large`, …)               |
| `PROTOCOL_VERSION`         | `2026-07-28`, the version every server is asked in first                                                                    |
| `LEGACY_PROTOCOL_VERSIONS` | `2025-11-25`, `2025-06-18`, `2025-03-26`: the versions with `initialize` a server that does not speak 2026-07-28 may choose |

Types: `IUpstreamClient`, `ICreateUpstreamClientArgs`, `IUpstreamSend`,
`IUpstreamHttpRequest`, `IUpstreamServer`, `IUpstreamLimits`,
`IUpstreamRequestContext`, `IToolCall`, `IUpstreamOutcome`, `IUpstreamTool`,
`IJsonRpcError`, `IClientInfo`, `IUpstreamErrorCode`, `IUpstreamError`.

Nothing of the client throws: `createUpstreamClient` and every request
return an `IResult` of `@fundusstack/platform-sdk/core`. The error, an `IUpstreamError`,
has an upstream code with its status (`502` for answers, `504` for silence,
`499` for a cancelled request) and `details` (`maxResponseBytes`,
`timeoutMs`, the HTTP `status`) that the MCP endpoint reports; limits or
headers the client must not send are `internal`.

## The client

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
  `service-gateway` (`createWayOutFetch` of `@fundusstack/server-sdk/http`), which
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

## Tests

`pnpm test` runs Vitest from `test/` against the package by its name. The
upstream MCP server is a stub on a network mocked with MSW
(`test/support/startStubMcpServer.ts`): the client sends with `fetch`, which
MSW intercepts, so the tests reach no real address. With `legacy` the stub
speaks a legacy version as the reference SDKs do (`createLegacyGate`):
`initialize` and sessions, `400` "Missing session ID", `404` for a session
it forgot (`endSessions`). The stub servers of the
service's features, which run in a container of their own, are in
`apps/service-mcp-gateway/test/support/stubs/servers/`.
