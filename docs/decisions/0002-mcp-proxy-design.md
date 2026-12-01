# 0002: MCP proxy design

- Status: accepted
- Date: 2026-12-01
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) (§2, §8), [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) (§1.6, §4, §7), [G-0013](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0013-code-first-services.md), [G-0014](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0014-event-type-names.md), [ADR 0001](./0001-access-model-and-spicedb-schema.md) (permissions of each item type, observe mode, kill switch)

## Context

The proxy is the hot path of the gateway and the part with the most protocol
decisions. The MCP endpoint, the upstream client and the authorisation step
are built in separate pieces of work, so the protocol rules they share are
written down here first.

Fixed inputs:

- MCP 2026-07-28 over Streamable HTTP, **remote servers only**; the gateway
  hosts no stdio servers.
- The proxy is part of the one image `fundus-mcp-gateway`, in TypeScript
  (G-0011 §2.1). It is not a separate deployable.
- MCP traffic reaches the gateway through the platform proxy at
  `/api/mcp-gateway/mcp/{virtualServer}` with the 60-second product JWT; the
  MCP client is in its `act` claim (G-0012 §4, §7). The service receives the
  path without `/api/mcp-gateway`.
- A virtual server bundles items from several upstream servers. Discovery is
  filtered, and every call is checked in SpiceDB, without an authorisation
  cache, so a kill switch takes effect on the next call.
- No token passthrough: the client's token never reaches a target system.
- Every call writes its audit record and one `FundusEvent` in one
  transaction (G-0011 §8.2).

MCP 2026-07-28 has no `initialize` handshake and no session id. Each request
stands alone and states its method and item name in the `Mcp-Method` and
`Mcp-Name` headers as well as in the body.

The keywords MUST, MUST NOT, SHOULD and MAY are used as in RFC 2119.

## Decision

### 1. Placement in the service

1. The endpoint is one Nitro file route,
   `src/routes/mcp/[virtualServer].post.ts`, with its own `defineRouteMeta`
   (G-0013 §2.1). There is no middleware in front of the route and no own
   dispatcher.
2. Its metadata documents it as the MCP exception to JSON:API
   (G-0012 §1.6): `operationId: callMcp`, tag `mcp`, `requestBody` and `200`
   response as `application/json` (a JSON-RPC message) or
   `text/event-stream`, the security scheme of the product JWT,
   `x-fundus-permission: mcp_gateway.use` and `x-fundus-events` listing the
   call events of section 7. The description states that per-item
   permissions are checked inside the request (ADR 0001) and that protocol
   errors are JSON-RPC errors, not JSON:API error documents.
3. Documented HTTP statuses: `200` (a JSON-RPC response, including JSON-RPC
   errors), `202` (a notification or a response from the client, accepted),
   `400` (unparseable body, not a single JSON-RPC message, unsupported
   protocol version, header and body disagree), `401` (missing or invalid
   product JWT), `404` (unknown virtual server, or one of another tenant)
   and `413` (request body above the limit). The coverage gate counts this
   operation and these statuses like every other operation
   (G-0013 §3.4). Other methods of the path answer Nitro's `405`.
4. The route middleware sets the operation's error format to JSON-RPC, so
   the `errorHandler` answers errors of this route with a JSON-RPC error
   object (`id: null` where the request id is unknown) instead of a
   JSON:API document.
5. The gateway has no `GET` route on the endpoint and does not push
   messages to clients outside a request in the first release (section 2.5).

### 2. Methods and protocol handling

1. **Exposed methods.** Each is governed by its own permission
   (ADR 0001); the default is deny:

   | Method                                       | Permission (ADR 0001)                                          |
   | -------------------------------------------- | -------------------------------------------------------------- |
   | `tools/list`, `tools/call`                   | the tool's call permission (`mcp_gateway/tool#call`)           |
   | `prompts/list`, `prompts/get`                | the prompt's permission                                        |
   | `resources/list`, `resources/templates/list` | the server's resource permission                               |
   | `resources/read`                             | the server's resource permission                               |
   | `completion/complete`                        | the permission of the prompt or resource it completes          |
   | sampling requests of an upstream server      | the server's sampling permission, off by default (section 2.4) |
   | elicitation requests of an upstream server   | none; relayed (section 2.4)                                    |

   The methods the protocol requires of every server (capability discovery
   and `ping`) are answered by the gateway itself from the virtual server's
   configuration; it announces only the capabilities above for item types
   the virtual server contains. Every other method, including
   `resources/subscribe`, `logging/setLevel` and tasks, answers `-32601`
   (method not found). Resource subscriptions need per-client state and
   are left out of the first release.

2. **Headers are for early rejection only.** The route reads `Mcp-Method`
   and `Mcp-Name` before the body and rejects at once an unknown or
   unsupported method, a name that does not match the name rules
   (section 3), and a protocol version other than `2026-07-28`. It then
   always parses the body. A body that is not exactly one JSON-RPC message
   (batches are not part of the protocol), or whose method or name differs
   from the headers, is rejected with `400` and `-32600` (invalid request).
   Authorisation and audit use the parsed body only.
3. **Order of steps** for a request, each step stopping the request:
   1. product JWT verified (tenant, principal, client from `act`);
   2. headers checked, body size limited and parsed, headers compared with
      the body;
   3. virtual server resolved within the tenant (`404` otherwise);
   4. the item resolved through the stored name mapping (section 3);
      unknown names answer `-32602` as the protocol defines;
   5. kill switch for the person, the server and the item;
   6. approval state of the server and the item, including a definition
      blocked by hash pinning (section 4);
   7. permission check in SpiceDB, uncached; in observe mode (ADR 0001) the
      check is evaluated and recorded but does not stop the call;
   8. arguments validated against the pinned input schema (section 6);
   9. connection to the target system resolved (section 5.4);
   10. forwarded to the upstream server with the limits of section 6;
   11. audit record and event written in one transaction (section 7);
   12. response returned.

   List methods run steps 1 to 7 for every item and return only the items
   that pass.

4. **Multi-round-trip requests.** Elicitation is supported in the first
   release and passed through: when an upstream server asks the client for
   input during a request, the gateway relays the question to the client
   and the answer back, unchanged. A sampling request of an upstream server
   is relayed only when the principal holds the server's sampling
   permission; otherwise the gateway answers the upstream server with an
   error and the client never sees it. When a round trip spans several HTTP
   requests, the state the gateway needs to continue (upstream server, item,
   the audit data collected so far) travels in the protocol's request state,
   sealed (encrypted and authenticated) with a key of the gateway and bound
   to tenant, principal, virtual server and an expiry, so any instance can
   continue it and no instance keeps it in memory.
5. **Notifications from upstream servers.**
   - `notifications/progress` and `notifications/cancelled` belonging to a
     forwarded request are passed through on that request's stream.
   - `notifications/tools/list_changed`, `prompts/list_changed` and
     `resources/list_changed` are not passed to clients; they trigger
     rediscovery and the hash check of that server (section 4).
   - Log messages and every other notification are dropped.
   - Clients learn about changed lists through the `ttlMs` the gateway sets
     on list results (section 4.4).

### 3. Names

1. **Tools and prompts** are exposed as `<serverPrefix>__<name>`, for
   example `jira__create_issue`.
2. The **server prefix** is set when the server is registered: lowercase
   letters, digits and `-`, 1 to 20 characters, no `__`, unique per tenant,
   and immutable afterwards, because clients and saved agent configurations
   refer to the exposed names.
3. Exposed names MUST be at most 64 characters and match
   `^[a-zA-Z0-9_-]+$` (some clients reject dots). When an upstream name
   does not fit, the gateway derives a fitting name (invalid characters
   replaced by `_`, shortened, with a short hash of the original name
   appended), shows it in the console and keeps it stable.
4. **The mapping is stored, not parsed.** For every item the gateway stores
   the exposed name, the upstream server and the upstream name, per tenant.
   A request is resolved by looking up the exposed name within the virtual
   server, never by splitting it at `__`.
5. **Resources** keep URIs, which are not names. The gateway exposes each
   resource as `mcp-gateway://<serverPrefix>/<upstream URI, percent-encoded>`
   and resolves the prefix through the stored prefix table, then decodes the
   upstream URI. Resource templates are rewritten the same way.

### 4. Discovery, caching and hash pinning

1. **Authorisation results are never cached.**
2. **Tools and prompts are served from the pinned catalog** in PostgreSQL,
   not from a live upstream list: a client sees exactly the approved and
   pinned definitions. Pinning is per tool and per prompt (FUN-72); a
   changed definition blocks that item until it is approved again.
3. **Change detection** runs for every approved server on an upstream
   `list_changed` notification and periodically, by default every
   5 minutes, configurable in `fundus.config.yaml`. The check always fetches
   a fresh list from the upstream server, ignoring any `ttlMs` the server
   announced, and compares each definition with its pinned hash. Instances
   coordinate through PostgreSQL so that only one instance checks a server
   at a time. A detected change emits
   `mcp_gateway.tool_definition_changed`.
4. **List results to clients** carry a `ttlMs` of at most the check
   interval, so clients refetch and see newly approved or blocked items.
5. **Resource lists** are dynamic and not pinned. The gateway caches an
   upstream resource list per server and principal for the `ttlMs` the
   upstream server announces, capped at the check interval. Resource
   contents are never cached.
6. Between two checks an upstream definition can change unnoticed for up
   to one check interval. Calls in that window still go out with the pinned
   name and are validated against the pinned schema. This is accepted.

### 5. Upstream connections

1. **Transport.** The upstream client speaks MCP 2026-07-28 over
   Streamable HTTP. A server that does not support this version is rejected
   at registration with a message naming the supported version.
2. **No token passthrough.** The client's `Authorization` header and
   cookies are never forwarded. Of the client's headers only `Accept`,
   `Content-Type`, `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name` and the
   trace context are forwarded; the gateway sets the credential of the
   target system itself.
3. **Address checks (SSRF).** Network restrictions to internal systems are
   the customer's firewalls; the gateway exists to reach them and does not
   block private addresses. It adds only a fixed, non-configurable block
   list of addresses next to it:
   - cloud metadata endpoints (`169.254.169.254`, `fd00:ec2::254`) and,
     with them, all of link-local (`169.254.0.0/16`, `fe80::/10`);
   - loopback (`127.0.0.0/8`, `::1`) and the unspecified addresses
     (`0.0.0.0`, `::`);
   - the gateway's own PostgreSQL, Valkey and SpiceDB and the platform's
     internal API, taken from `fundus.config.yaml` and resolved like any
     other host.

   IPv4-mapped IPv6 addresses are checked as IPv4. The check runs against
   the resolved IP **at connect time**, in the connection's DNS lookup, so
   DNS rebinding between check and connect is not possible. Redirects are
   followed up to 3 times, each target checked the same way; a redirect
   from `https` to `http` is refused. Upstream URLs use `https`; `http` is
   allowed only when the operator enables it in `fundus.config.yaml`.
   `isForbiddenAddress` of `@fundusstack/events-server` is the starting
   point; the address check and the checked connection are extended there
   (or in a new `@fundusstack` package), not written in the gateway.

4. **Missing connection.** When an item needs a personal connection to the
   target system that the person does not have, or the target system
   rejects the stored credential, the gateway asks the client with a
   URL-mode elicitation carrying a "Connect your account" link to the
   console, as the protocol defines it (including its URL-elicitation-required
   error, `-32042`). Clients that do not announce URL-mode elicitation
   receive a JSON-RPC error carrying the same link (`-32004`, section 8).

### 6. Limits and validation

1. **Call timeout** 60 seconds and **response size limit** 10 MB by
   default. Holders of `mcp_gateway.manage_servers` MAY change both per
   server, up to an operator maximum in `fundus.config.yaml`. The size is
   counted over every byte received from the upstream server for one
   request, streamed messages included. Time spent waiting for the client's
   answer to an elicitation does not count towards the call timeout; it has
   its own limit in `fundus.config.yaml` (default 10 minutes).
2. **Request body limit** 1 MB by default, set by the operator
   (`413` above it).
3. **Client disconnect cancels the upstream call:** the upstream request is
   aborted and cancelled as the protocol defines. The audit records the call
   as cancelled.
4. **Argument validation** is on by default: `tools/call` arguments are
   validated against the pinned input schema before forwarding, and a
   failure answers `-32602` (invalid params) with the failing paths. Holders
   of `mcp_gateway.manage_servers` MAY switch it off per server; the change
   emits `mcp_gateway.server_updated`. The JSON Schema validator is a
   runtime dependency justified in the implementing pull request
   (G-0013 §4.9).

### 7. Audit and events

1. Every request of `tools/call`, `prompts/get`, `resources/read` and
   `completion/complete` that reaches step 3 of section 2.3 writes one audit
   record and one `FundusEvent`, with `source: "fundus-mcp-gateway"` and
   the `tenantId`, in one transaction. Events:

   | Method                | Allowed                            | Refused                         |
   | --------------------- | ---------------------------------- | ------------------------------- |
   | `tools/call`          | `mcp_gateway.tool_called`          | `mcp_gateway.tool_denied`       |
   | `prompts/get`         | `mcp_gateway.prompt_retrieved`     | `mcp_gateway.prompt_denied`     |
   | `resources/read`      | `mcp_gateway.resource_read`        | `mcp_gateway.resource_denied`   |
   | `completion/complete` | `mcp_gateway.completion_requested` | `mcp_gateway.completion_denied` |

   A call that went through in observe mode although it would have been
   denied is a `…_called` (or `…_retrieved`, `…_read`, `…_requested`)
   event flagged as would-have-been-denied (ADR 0001).

2. The record holds who (pseudonymised), the client, virtual server,
   server, item, method, outcome (`succeeded`, `denied`, `failed`,
   `timed_out`, `cancelled`), the error code, duration and sizes. It does
   **not** hold arguments, results or answers in the first release.
3. **Elicitation** is recorded in the record of the call it belongs to:
   that a question was asked, its field names, and whether it was answered,
   declined or cancelled, never the answers. Sampling requests are recorded
   the same way: asked, relayed or refused.
4. List methods are discovery, not access to a target system; they are not
   audited as calls.
5. If writing the record fails after the upstream server answered, the
   client receives `-32603` (internal error) instead of the result, and the
   failure is logged as an operational error.

### 8. Errors: no dead ends

Every refusal says what happened and what the person can do next, in the
JSON-RPC `message` (human-readable) and in `data` (machine-readable: a
`reason` code and, where there is one, a `url`). There is no access-request
workflow in the first release.

| Situation                         | Code     | Next step in the message                                          |
| --------------------------------- | -------- | ----------------------------------------------------------------- |
| Unknown method                    | `-32601` | none                                                              |
| Unknown item, invalid arguments   | `-32602` | the failing argument paths                                        |
| Missing permission                | `-32001` | which permission is missing and a link to the item in the catalog |
| Item or server awaiting approval  | `-32002` | that it awaits approval by an administrator                       |
| Stopped by the kill switch        | `-32003` | that an administrator stopped it; no reason, no name, no scope    |
| Missing connection                | `-32004` | the "Connect your account" link (section 5.4)                     |
| Upstream unreachable or timed out | `-32005` | that the target system did not answer, and to try again later     |
| Upstream response too large       | `-32006` | that the answer exceeded the limit, and to narrow the request     |
| Audit could not be written        | `-32603` | to try again later                                                |

Errors and tool results of the upstream server (`isError: true`) are passed
through unchanged. The codes are part of `@fundusstack/mcp-gateway-contracts`.

## Consequences

- The MCP endpoint is an ordinary documented operation: the snapshot, the
  coverage gate and route middleware apply to it like to every other route,
  and its Cucumber features prove its HTTP statuses. The JSON-RPC error
  codes are proven by scenarios against a stub upstream server.
- No per-client state in memory: any instance can serve any request, which
  keeps horizontal scaling simple and makes the sealed request state of
  multi-round-trip requests the only place where continuity lives.
- Serving tools and prompts from the pinned catalog makes discovery fast and
  independent of upstream availability, and makes "nothing changes
  silently" hold for what clients see. The price is a detection window of
  one check interval for changes on the upstream side.
- Clients and upstream servers must speak MCP 2026-07-28. If vendor servers
  lag behind, an adapter for older upstream versions (session handling on
  the upstream side only) is a follow-up; it would not change the client
  side.
- No push to clients and no resource subscriptions in the first release;
  `ttlMs` on lists is the only change signal. A `GET` stream would be a new
  route and an amendment of this ADR.
- The address check and the checked connection are shared code and go
  into a `@fundusstack` package before the upstream client is built.
- New event types: `prompt_retrieved`, `prompt_denied`, `resource_read`,
  `resource_denied`, `completion_requested`, `completion_denied` and
  `server_updated`, added to the README and to the contracts package.
- Decisions taken as the more restrictive option and open to revision:
  the fixed block list includes all of link-local; `http` upstreams need
  the operator's consent; redirects are limited to 3; the request body is
  limited to 1 MB; arguments, results and answers are not stored in the
  audit; the server prefix is immutable; only protocol version 2026-07-28
  is accepted.

## Alternatives considered

- **A middleware in front of the routes instead of a file route:** it would
  keep MCP out of the OpenAPI document, but the endpoint would escape the
  snapshot and the coverage gate, and G-0013 reserves middleware for
  operation-independent steps.
- **Only `tools/list` and `tools/call`:** a smaller surface, but prompts,
  resources and completion are part of how vendor servers are used, and
  each can be governed by its own permission.
- **Deciding on the headers alone:** faster, but a client could state one
  tool in the header and call another in the body. The body is the
  authority; headers only reject early.
- **Dots as separator (`jira.create_issue`):** rejected by some clients.
  **Parsing names at the separator:** breaks on upstream names containing
  `__` and on shortened names; a stored mapping does not.
- **Serving live upstream lists, cached by `ttlMs`:** fresher, but a
  changed definition would reach clients before it is detected and
  approved.
- **A configurable allow-list of upstream networks:** duplicates the
  customer's firewalls and fails in the first installation; a small fixed
  block list protects what only the gateway can know about.
- **Refusing elicitation in the first release:** simpler, but vendor
  servers use it for confirmations and the missing-connection flow needs it.
- **Denials as tool results (`isError: true`):** visible to the model, but
  they would look like answers of the target system in the audit and in
  clients; a JSON-RPC error with a human-readable message is unambiguous.
- **No argument validation:** less latency, but the pinned schema is the
  approved contract, and calls outside it should not reach the target
  system.
