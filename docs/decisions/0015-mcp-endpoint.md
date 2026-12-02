# 0015: The MCP endpoint and its conformance to MCP 2026-07-28

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0002](./0002-mcp-proxy-design.md) §1, §2, §9,
  [ADR 0012](./0012-virtual-servers.md),
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §1.6, §4, §7,
  [G-0013](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0013-code-first-services.md)
- Amends: [ADR 0002](./0002-mcp-proxy-design.md) §1.3, §2.1, §2.2, §2.5, §9
  (error codes, `ping`, a request without `_meta`, `406`, headers checked
  after the body is parsed),
  [ADR 0001](./0001-access-model-and-spicedb-schema.md) §3, §5 (`ping`),
  [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §1 and
  [ADR 0005](./0005-upstream-client-package-and-address-guard.md) (the codes they name)

## Context

FUN-73 builds the inbound endpoint of ADR 0002: `POST /mcp/{virtualServer}`
with the protocol checks, the virtual server, the caller and the client, and
`server/discover`. Listing and calling items follow in their own work
(FUN-74, FUN-75). Checked against the published specification of MCP
2026-07-28 (basic protocol, Streamable HTTP, versioning, `server/discover`,
caching, error codes), ADR 0002 disagrees with it in four places:

- **Error codes.** The specification divides the JSON-RPC server range:
  `-32000` to `-32019` is legacy, and "new codes MUST NOT be allocated in
  this sub-range"; `-32020` to `-32099` is reserved for the specification;
  `-32002` and `-32042` are reserved from earlier versions and MUST NOT be
  emitted. New codes for purposes it does not define "SHOULD be allocated
  outside the JSON-RPC reserved range (`-32768` to `-32000`)". ADR 0002 §9
  allocates `-32001` to `-32007`, including `-32002`.
- **`ping` was removed** in 2026-07-28; ADR 0002 §2.5 and ADR 0001 §3 still
  have the gateway answer it.
- **A request without the required `_meta`** (protocol version, client
  capabilities) is malformed and MUST be answered `400` with `-32602`; ADR
  0002 §2.1 answers a missing `_meta` version with `-32020`.
- **The unsupported version error** is `-32022`
  (`UnsupportedProtocolVersionError`, `data.supported` and
  `data.requested`), which ADR 0002 names without its code.

The implementation also needed decisions ADR 0002 leaves open.

## Decision

### 1. Error codes

1. The codes are `mcpErrorCodes` of `@funduslabs/mcp-gateway-contracts`.
   The protocol's codes keep their meaning: `-32700`, `-32600` to `-32603`,
   `-32020` (header mismatch), `-32021` (missing client capability),
   `-32022` (unsupported protocol version).
2. The gateway's own codes move out of the reserved range, keeping their
   last digit so the tables stay readable:

   | Situation                                  | ADR 0002 | Now      |
   | ------------------------------------------ | -------- | -------- |
   | Missing permission                         | `-32001` | `-31001` |
   | Item or server awaiting approval           | `-32002` | `-31002` |
   | Stopped by the kill switch                 | `-32003` | `-31003` |
   | Missing connection                         | `-32004` | `-31004` |
   | Upstream unreachable, timed out, unchecked | `-32005` | `-31005` |
   | Upstream response too large                | `-32006` | `-31006` |
   | Input request not allowed                  | `-32007` | `-31007` |

   `-32603` for a call that could not be recorded stays: it is the
   protocol's internal error. The `errorCode` of the call events follows the
   new codes; no gateway emitted the old ones.

3. Every JSON-RPC error carries `data.reason`, the `FundusError` code
   (`header_mismatch`, `not_found`, `stopped`, …), and the fields of the
   situation (`header`, `permission`, `supported`, `url`).

### 2. Protocol corrections

1. `ping` is not a method of 2026-07-28; like `initialize`, `logging/*` and
   `subscriptions/listen` it answers `404` `-32601`.
2. A request whose `_meta` lacks `io.modelcontextprotocol/protocolVersion`
   or `io.modelcontextprotocol/clientCapabilities` is `400` `-32602`. A
   `_meta` version that differs from `MCP-Protocol-Version` stays `400`
   `-32020`; a missing `MCP-Protocol-Version` header is `-32020`; a version
   other than `2026-07-28` is `400` `-32022` with
   `data.supported: ["2026-07-28"]` and `data.requested`, unless the body's
   `_meta` states another version, which is a mismatch (`-32020`).
3. **Notifications.** The only client notification of 2026-07-28 is
   `notifications/cancelled`, which over Streamable HTTP has no effect
   (closing the stream cancels). It is accepted with `202` once the
   virtual server is known and `gateway#admitted` holds; a refused one has
   no id to answer and is `403` with the refusal's code. Any other
   notification is `404` `-32601`.
   The specification leaves the headers of a notification open, so
   `Mcp-Method` is compared when sent and not required;
   `MCP-Protocol-Version` is required on every POST, as the transport says.
4. **`Accept`** must allow both `application/json` and `text/event-stream`
   (`406`, `-32600`, `not_acceptable`), as the transport requires of
   clients. A single response is JSON unless the client gives
   `text/event-stream` a higher `q`; then it is an event stream with one
   event. Responses with messages before them (progress, FUN-75) are
   always streams. The documented statuses of `callMcp` gain `406`.
5. **Every result** carries `resultType` and
   `_meta["io.modelcontextprotocol/serverInfo"]`: `name`
   `fundus-mcp-gateway`, the virtual server's name as `title`, the
   gateway's version.

### 3. Decisions the endpoint needed

1. **Errors as JSON-RPC.** The first route middleware, `jsonRpcErrors()`,
   marks the request; the service's `errorHandler` writes every error of
   the route, a `401` of the product authentication included, as a
   JSON-RPC error response with the status and headers the shared error
   handler chose, and the request's id once the body was read; before
   that, and for a notification, `id` is left out (MCP's error response
   allows only a string or integer id, never `null`). A server error (`5xx`) says only that the gateway could not
   answer, with its `reason`; the cause is logged, never sent. JSON-RPC is
   MCP's only use in the stack, so this stays in the gateway instead of
   becoming an error format of `@funduslabs/server`.
2. **Order of the checks.** The product JWT, then `Origin` (route
   middleware, before even `Accept`), then `Accept`, the body (limit, one
   JSON-RPC message with a string or integer id, UTF-8), then the protocol
   headers. This replaces the early header rejection of ADR 0002 §2.2:
   reading a body of at most the limit costs little, and a refusal can then
   answer the request's id, which a client needs to match it. An
   `Mcp-Method` that names a method the gateway does not serve but differs
   from the body is therefore a header mismatch (`-32020`), not `-32601`.
3. **The virtual server** is resolved by its slug in the caller's tenant.
   A malformed slug, an unknown one, one of another tenant and every slug
   of a tenant that has not provisioned its gateway are the same `404`
   (`-32600`, `not_found`). A virtual server is no access boundary (ADR
   0012 §6), so any admitted person of the tenant reaches it.
4. **`gateway#admitted`** is checked on every request, notifications
   included, after the virtual server. When SpiceDB refuses, a second check chooses the message: without
   `mcp_gateway.use` `-31001` naming it (a direct call or a permission
   revoked after the platform proxy checked it), otherwise `-31003`
   without reason or scope. For a request both are `200` JSON-RPC errors
   answering its id (ADR 0002 §1.3); for a notification `403` (§2.3).
5. **Principal and client** are taken from the product JWT only: tenant
   and principal, and the OAuth application in `act`, kept with the
   client's declared `clientInfo` and capabilities in the context method
   handlers get. Nothing in the body or headers names who calls.
6. **`Origin`**, when sent, must be exactly the serialised origin the
   platform proxy forwarded the request from (`X-Forwarded-Proto` and
   `X-Forwarded-Host`, which it always sets): no path, no second value, not
   `null`. Without those headers no `Origin` is accepted (`403`, `-32600`,
   `origin_forbidden`).
7. **The body limit** is `mcp.requestBodyLimit` in `fundus.config.yaml`,
   1 MiB by default. It is enforced on the declared length and on the
   bytes received, so a larger body is never held in full (`413`).
8. **`server/discover`** announces only item types the virtual server
   contains and the endpoint serves: tools once `tools/list` is served and
   one of its tools is available; prompts, resources and `completions` once
   the gateway stores them. No `listChanged`, since `subscriptions/listen`
   is not offered. `ttlMs` is 60 seconds, at most the interval of the definition checks, and
   `cacheScope` is `private` (ADR 0002 §4.5). The virtual server's
   description is its `instructions`.
9. **Methods not built yet** answer `404` `-32601` like unsupported ones,
   and `server/discover` does not announce them; each joins the method
   table when its work lands. `Mcp-Param-*` headers are compared by
   `tools/call`, which knows the pinned input schema (FUN-75).
10. **Declared events.** `callMcp` declares `x-fundus-events: []` until the
    call events of ADR 0002 §8 are emitted (FUN-75); the contract gate
    requires every declared event to be written.

## Consequences

- Clients get codes the specification allows, and no gateway code can be
  mistaken for a protocol one. Consumers of the call events and of the
  contracts package see the new codes (a minor version of the contracts).
- The endpoint is a documented operation like any other: the snapshot,
  the coverage gate and the contract suite cover it, with the statuses
  `200`, `202`, `400`, `401`, `403`, `404`, `406` and `413`.
- Until FUN-74 and FUN-75 land, a client can connect and discover the
  virtual server but sees no tools.
- Decisions taken as the more restrictive option and open to revision:
  both media types required in `Accept`; any notification other than
  `notifications/cancelled` refused; a tenant without a provisioned gateway
  has no reachable virtual server; `Origin` accepted only against the
  forwarded tenant origin.

## Alternatives considered

- **Keeping `-32001` to `-32007`:** the codes are in the documents already,
  but the specification forbids new codes there and `-32002` outright, and
  clients may give the legacy range meanings of their own.
- **Positive application codes:** allowed, but JSON-RPC errors are negative
  by custom and some clients treat positive codes as malformed.
- **A JSON-RPC error format in `@funduslabs/server`:** reusable in theory,
  but no other product speaks JSON-RPC, and it would delay the endpoint by
  a release of the stack.
- **Announcing tools in `server/discover` before `tools/list` is served:**
  clients would ask for a list the endpoint cannot give.
- **Always answering with an event stream:** valid, but single responses
  are simpler for clients and proxies as JSON.
