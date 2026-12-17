# @fundusstack/mcp-gateway-upstream

Internal package (not published) of the MCP Gateway: the client for
upstream MCP servers, MCP 2026-07-28 over Streamable HTTP to remote
servers, and the stub MCP server every test that reaches an upstream server
runs against.
The service creates both at start (`application.upstream`).

| Export                 | Purpose                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `createUpstreamClient` | `UpstreamClient`: `listTools` (every page, fresh), `callTool` (one round, JSON or event stream), `refreshConnections`, `close` |
| `createUpstreamGuard`  | `UpstreamGuard`: the address guard with the gateway's own hosts, resolved at start and periodically                            |
| `resourceMetadataOf`   | The Protected Resource Metadata URL of an `upstream_unauthorized` error (kept out of its details: upstream-controlled)         |
| `upstreamErrorCodes`   | Codes of the `UpstreamError`s the client fails with (`upstream_timed_out`, `upstream_response_too_large`, …)                   |
| `protocolVersion`      | `2026-07-28`, the only version spoken upstream                                                                                 |

Types: `UpstreamClient`, `UpstreamClientInput`, `UpstreamServer`,
`UpstreamLimits`, `UpstreamRequestOptions`, `ToolCall`, `UpstreamOutcome`,
`UpstreamTool`, `JsonRpcError`, `ClientInfo`, `UpstreamErrorCode`, `UpstreamError`.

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
  complete, and the response size counted on the bytes received and
  decoded (gzip, deflate, br). A server's own limits are capped at the
  operator's maxima. Cancelling (`signal`) closes the connection.
- **Connections** go through the agents of the current address guard
  (`createProtectedAddressGuard` of `@fundusstack/server`, asked again before
  every hop and counted against the timeout): the exact address dialled is
  checked, also for redirects, which are followed only as `307`/`308` to the
  server's own origin without user info, at most 3 times, their bodies
  unread. `https` only, unless `allowHttp`. Pooled connections are kept per
  `connectionScope` of the server (the tenant) and dropped when the guard
  changes: `refreshConnections` takes the new guard at once (the service
  calls it when the protected addresses change), closing pooled sockets,
  sockets still connecting and sockets to an address the new guard
  refuses. `close` cancels every running request and refuses later ones.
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

`src/testing/serveStubs.ts` runs both in a container: plain Node with `src/`
copied in, which starts them on request on a range of ports, names
`http://127.0.0.1:<port>` in their URLs and lets the tests read and change
them over an HTTP control port. The features of the service run their stub
servers this way.

## Tests

`pnpm test` runs Vitest against the stub over real connections.
