# @fundusstack/mcp-gateway-upstream

Internal package (not published) of the MCP Gateway: the client for
upstream MCP servers, MCP 2026-07-28 over Streamable HTTP to remote
servers, and the stub servers every test that reaches an upstream server
runs against.
The service creates both at start (`application.upstream`).

| Export                 | Purpose                                                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `createUpstreamClient` | `UpstreamClient`: `listTools` (every page, fresh), `callTool` (one round, JSON or event stream), `close`               |
| `resourceMetadataOf`   | The Protected Resource Metadata URL of an `upstream_unauthorized` error (kept out of its details: upstream-controlled) |
| `upstreamError`        | An `UpstreamError` with the status of its code, for a `send` that maps its own failures                                |
| `upstreamErrorCodes`   | Codes of the `UpstreamError`s the client fails with (`upstream_timed_out`, `upstream_response_too_large`, …)           |
| `protocolVersion`      | `2026-07-28`, the only version spoken upstream                                                                         |

Types: `UpstreamClient`, `UpstreamClientInput`, `UpstreamSend`,
`UpstreamHttpRequest`, `UpstreamServer`, `UpstreamLimits`,
`UpstreamRequestOptions`, `ToolCall`, `UpstreamOutcome`, `UpstreamTool`,
`JsonRpcError`, `ClientInfo`, `UpstreamErrorCode`, `UpstreamError`.

Nothing of the client throws: `createUpstreamClient` and every request
return an `IResult` of `@fundusstack/core`. The error, an `UpstreamError`,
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
  `service-gateway` (`createWayOutFetch` of `@fundusstack/server`), which
  checks the address it connects to and presents the tenant's client
  certificate (policy § 9.5 (6)); `send` maps the way out's refusals to
  upstream error codes. Redirects are followed only as `307`/`308` to the
  server's own origin without user info, at most 3 times, their bodies
  unread, each as a request of its own, which the way out checks again.
  `https` only, unless `allowHttp`. `close` cancels every running request
  and refuses later ones.
- **`listTools`** fetches every page afresh (no cache), all
  pages within one response size limit; more than `maxPages` pages (100), a
  repeated cursor or a tool listed twice is `upstream_protocol_error`, and a
  JSON-RPC error is `upstream_rpc_error` with its code only.

## The stub MCP server

`startStubMcpServer({ tools, pageSize, requiredToken, listError, listDelayMs })` from
`@fundusstack/mcp-gateway-upstream/testing` serves `tools/list` (paged) and
`tools/call` on `http://127.0.0.1:<port>/mcp`. Each tool's answer is
configurable (`StubAnswer`): a result or JSON-RPC error, JSON or an event
stream with progress, raw stream `frames`, a delay, padding, gzip, or an
HTTP error status. It
records every request (`requests`), counts connections closed before the
answer (`closedEarly`), changes its tools at runtime (`setTools`), redirects
(`setRedirect`), and with `requiredToken` answers `401` with
`WWW-Authenticate: Bearer resource_metadata="…"` and serves that Protected
Resource Metadata. Like a strict server it answers `400` when
`MCP-Protocol-Version`, `Mcp-Method` or `Mcp-Name` (decoded) do not match
the body.

`startStubAuthorizationServer()` is the OAuth authorization server of
servers people connect to. Both listen on `127.0.0.1` and name it in their
URLs unless `host`, `port` and `origin` say otherwise.

`startStubWayOut()` stands in for the way out of `service-gateway` in the
service's features: it passes each call on to the URL of `X-Fundus-Url`,
streamed both ways and without following redirects, accepts only a JWT for
`gateway` with a `tenantId` (unverified), refuses the metadata addresses of
cloud providers and records every call with its tenant. Unlike the real
one it reaches loopback, where the stub servers are.

`src/testing/serveStubs.ts` runs them in a container: plain Node with `src/`
copied in, which starts the stub way out on `WAY_OUT_PORT` and the stub
servers on request on a range of ports, names `http://127.0.0.1:<port>` in
their URLs and lets the tests read and change them over an HTTP control
port. The features of the service run their stub servers this way.

## Tests

`pnpm test` runs Vitest against the stub over real connections.
