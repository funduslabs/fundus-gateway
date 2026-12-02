# @funduslabs/mcp-gateway-upstream

Internal package (not published) of the MCP Gateway: the client for
upstream MCP servers, MCP 2026-07-28 over Streamable HTTP to remote
servers, and the stub MCP server every test that reaches an upstream server
runs against ([ADR 0002](../../docs/decisions/0002-mcp-proxy-design.md)
§6, §7; [ADR 0004](../../docs/decisions/0004-upstream-client-package-and-address-guard.md)).
The service creates both at start (`application.upstream`).

| Export                 | Purpose                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| `createUpstreamClient` | `UpstreamClient`: `listTools` (every page, fresh), `callTool` (one round, JSON or event stream), `close`   |
| `createUpstreamGuard`  | `UpstreamGuard`: the address guard with the gateway's own hosts, resolved at start and periodically        |
| `upstreamErrorCodes`   | Codes of the `FundusError`s the client fails with (`upstream_timed_out`, `upstream_response_too_large`, …) |
| `protocolVersion`      | `2026-07-28`, the only version spoken upstream                                                             |

Types: `UpstreamClient`, `UpstreamClientInput`, `UpstreamServer`,
`UpstreamLimits`, `UpstreamRequestOptions`, `ToolCall`, `UpstreamOutcome`,
`UpstreamTool`, `JsonRpcError`, `ClientInfo`, `UpstreamErrorCode`,
`UpstreamGuard`, `UpstreamGuardInput`.

## The client

- **Requests are built, never copied** (ADR 0002 §6.2, §6.3):
  `Content-Type`, `Accept`, `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`
  and `Mcp-Param-*` (Base64 as `=?base64?…?=` when not printable ASCII), a
  child `traceparent` of the caller's trace, and `_meta` with the protocol
  version, the gateway as `clientInfo`, the capabilities it will relay and
  the client's progress token. The caller supplies the target system's
  credential as headers per request; headers that would replace a protocol
  header are refused. The client sees no incoming request, so a client's
  token cannot reach an upstream server.
- **Answers** come as JSON or on an event stream: `notifications/progress`
  goes to `onProgress`, every other notification is dropped. Results,
  `isError` results and JSON-RPC errors of `tools/call` are passed through
  unchanged.
- **Limits** per upstream request: the timeout until the answer is
  complete, and the response size counted on the bytes received and
  decoded (gzip, deflate, br). A server's own limits are capped at the
  operator's maxima. Cancelling (`signal`) closes the connection.
- **Connections** go through the agents of the current address guard: the
  exact address dialled is checked, also for redirects, which are followed
  only as `307`/`308` to the server's own origin, at most 3 times. `https`
  only, unless `allowHttp`.
- **`listTools`** fetches every page afresh (no cache, ADR 0002 §4.2); more
  than `maxPages` pages (100), a repeated cursor or a tool listed twice is
  `upstream_protocol_error`.

## The stub MCP server

`startStubMcpServer({ tools, pageSize, requiredToken })` from
`@funduslabs/mcp-gateway-upstream/testing` serves `tools/list` (paged) and
`tools/call` on `http://127.0.0.1:<port>/mcp`. Each tool's answer is
configurable (`StubAnswer`): a result or JSON-RPC error, JSON or an event
stream with progress, a delay, padding, gzip, or an HTTP error status. It
records every request (`requests`), counts connections closed before the
answer (`closedEarly`), changes its tools at runtime (`setTools`), redirects
(`setRedirect`), and with `requiredToken` answers `401` with
`WWW-Authenticate: Bearer resource_metadata="…"` and serves that Protected
Resource Metadata. Like a strict server it answers `400` when
`MCP-Protocol-Version`, `Mcp-Method` or `Mcp-Name` do not match the body.

## Tests

`pnpm test` runs Vitest against the stub over real connections.
