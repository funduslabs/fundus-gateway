# 0002: MCP proxy design

- Status: accepted
- Date: 2026-12-01
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) (§2, §7, §8), [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) (§1.6, §4, §7), [G-0013](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0013-code-first-services.md), [G-0014](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0014-event-type-names.md), [ADR 0001](./0001-access-model-and-spicedb-schema.md) (permissions, observe mode, kill switch, ZedTokens)
- Amended by: [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) (§5.5: input requests are recorded by type, mode and disposition only), [ADR 0005](./0005-upstream-client-package-and-address-guard.md) (§6.4: the address guard is `createAddressGuard` of `@funduslabs/server`), [ADR 0013](./0013-tool-definition-pinning.md) (§2.6, §4.2: a changed definition withholds that tool, not its server; no normalisation before hashing; a call in flight loses its result), [ADR 0014](./0014-mcp-endpoint.md) (§1.3, §2.1, §2.2, §2.5, §9: the gateway's error codes move to `-31001`…`-31007` as MCP 2026-07-28 requires, `ping` is gone, a request without `_meta` is `-32602`, `406`)
- Amends: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §3 (a refused `tools/call` names what is missing instead of looking like an unknown tool, section 9; `subscriptions/listen` for clients is not offered in the first release, section 2.5)

## Context

The proxy is the hot path of the gateway and the part with the most protocol
decisions. The MCP endpoint (FUN-73), the upstream client (FUN-64) and the
authorisation step are built in separate pieces of work, so the protocol
rules they share are written down here first.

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

MCP 2026-07-28 removed the `initialize` handshake, protocol sessions and the
`GET` stream. Every request carries its protocol version and the client's
capabilities in `_meta`, and repeats its method in the `Mcp-Method`
header and, for calls, its item name in `Mcp-Name`. A server that needs input from the
person (elicitation, sampling) returns an `input_required` result, and the
client retries the original request with the answers (multi-round-trip
requests, MRTR). List changes are delivered on a `subscriptions/listen`
stream.

The keywords MUST, MUST NOT, SHOULD and MAY are used as in RFC 2119.

## Decision

### 1. Placement in the service

1. The endpoint is one Nitro file route,
   `src/routes/mcp/[virtualServer].post.ts`, with its own `defineRouteMeta`
   (G-0013 §2.1). The route owns the MCP dispatch; it uses the service's
   standard Nitro middleware (request id, access log, error hand-over) and
   per-route middleware like every other route. There is no own dispatcher.
2. Its metadata documents it as the MCP exception to JSON:API
   (G-0012 §1.6): `operationId: callMcp`, tag `mcp`, `requestBody` and `200`
   response (the request body is one JSON-RPC message as
   `application/json`; the `200` response is that or a
   `text/event-stream`), the public security schemes of the platform
   (`bearerToken`, `oauth`; the service itself accepts only the product
   JWT, see [docs/api.md](../api.md) §2),
   `x-fundus-permission: mcp_gateway.use` and `x-fundus-events` listing the
   call events of section 8. The description states that per-item
   permissions are checked inside the request (ADR 0001) and that errors are
   JSON-RPC errors, not JSON:API error documents.
3. Documented HTTP statuses, each proven by the coverage gate
   (G-0013 §3.4):

   | Status | When                                                                                                                             |
   | ------ | -------------------------------------------------------------------------------------------------------------------------------- |
   | `200`  | a JSON-RPC response, including JSON-RPC errors about the item or the call                                                        |
   | `202`  | a notification from the client, accepted, no body                                                                                |
   | `400`  | unparseable body, not exactly one JSON-RPC message, headers that disagree with the body (`-32020`), unsupported protocol version |
   | `401`  | missing or invalid product JWT                                                                                                   |
   | `403`  | an `Origin` header that is not the tenant origin                                                                                 |
   | `404`  | unknown virtual server, or one of another tenant; a method the gateway does not support (`-32601`)                               |
   | `406`  | `Accept` without `application/json` or `text/event-stream` (ADR 0015)                                                            |
   | `413`  | request body above the limit                                                                                                     |

   `GET` and `DELETE` on the path answer Nitro's `405`.

4. The route middleware sets the operation's error format to JSON-RPC, so
   the `errorHandler` answers errors of this route with a JSON-RPC error
   object (`id: null` where the request id is unknown) instead of a
   JSON:API document.
5. The gateway validates `Origin` itself, as defence in depth: when present
   it MUST be the tenant origin. The platform proxy SHOULD apply the same
   rule for every MCP path.

### 2. Protocol handling

1. **Protocol version.** Only `2026-07-28` is accepted. The
   `MCP-Protocol-Version` header and
   `_meta["io.modelcontextprotocol/protocolVersion"]` MUST both be present
   and equal; a missing header or a differing value answers `400` with
   `-32020` (header mismatch), a request without the `_meta` value `400`
   with `-32602`, as the protocol prescribes (ADR 0015). A version other
   than `2026-07-28` answers `400` with the protocol's
   `UnsupportedProtocolVersionError` (`-32022`), listing `2026-07-28`.
2. **Headers reject early; the body decides.** (Amended by ADR 0014 §3.2:
   the headers are checked after the body is parsed, so a refusal answers
   the request's id.) The route reads
   `MCP-Protocol-Version` and `Mcp-Method` before the body and answers an
   unsupported version or method at once. It then always parses the body
   and compares, as the transport defines: `Mcp-Method` with `method`,
   `Mcp-Name` (decoded from `=?base64?…?=` where used) with `params.name`
   or `params.uri`, and every `Mcp-Param-*` header with the argument it
   mirrors. `Mcp-Name` is required for `tools/call`, `prompts/get` and
   `resources/read`. A missing or differing header answers `400` with
   `-32020` (header mismatch). Authorisation and audit use the parsed body
   only.
3. **`Mcp-Param-*` headers** exist for tool arguments annotated with
   `x-mcp-header` in the pinned input schema, which the gateway exposes
   unchanged. Their check (2.2) always runs, also on servers whose argument
   validation is switched off (section 7.4).
4. **Client capabilities** are read per request from
   `_meta["io.modelcontextprotocol/clientCapabilities"]`. The gateway
   relays to an upstream server only the input types the client declared
   (section 5).
5. **Exposed methods.** Each is governed by the permission ADR 0001 defines;
   the default is deny:

   | Method                                       | Checked (ADR 0001)                                                            |
   | -------------------------------------------- | ----------------------------------------------------------------------------- |
   | `tools/list`, `tools/call`                   | `tool#admit` enforced; `tool#call` evaluated for the audit (observe mode)     |
   | `prompts/list`, `prompts/get`                | `prompt#get`                                                                  |
   | `resources/list`, `resources/templates/list` | `server#read_resources`                                                       |
   | `resources/read`                             | `server#read_resources`                                                       |
   | `completion/complete`                        | `prompt#get` for a `ref/prompt`, `server#read_resources` for a `ref/resource` |
   | `sampling/createMessage` input requests      | `server#sample` of the server asking, checked when it asks (section 5)        |
   | `elicitation/create` input requests          | none; they occur only inside an admitted request (section 5)                  |
   | every request, and `server/discover`         | `gateway#admitted`; `server/discover` answered by the gateway                 |

   Observe mode applies to tools only (ADR 0001 §7); prompts, resources,
   completion and sampling are always enforced. `server/discover` returns
   the capabilities of the virtual server: only the item types it contains,
   and `completions` when it contains prompts or resources. Every other
   method, including `ping` (removed in 2026-07-28, ADR 0015),
   `subscriptions/listen` and `logging/*`, answers `404` with `-32601`. Clients learn of list changes through the cache hints of
   section 4.5 in the first release; `subscriptions/listen` for clients,
   which ADR 0001 §3 allows, is deferred (an amendment of ADR 0001).

6. **Order of steps** for a request, each step able to stop it:
   1. product JWT verified (tenant, principal, client from `act`), `Origin`
      checked;
   2. version and method headers checked, body size limited and parsed,
      headers compared with the body (amended by ADR 0014 §3.2: the body
      is parsed first, then the headers are checked and compared);
   3. virtual server resolved within the tenant (`404` otherwise);
   4. the item resolved through the stored mapping (section 3); a name or
      URI that is not part of this virtual server answers `-32602`, as the
      protocol defines for unknown items;
   5. on a retry of a multi-round-trip request: the sealed state verified
      and the waiting call taken over (sections 5.3 and 8.1);
   6. the item and its server checked in PostgreSQL: the server approved,
      the item's pinned definition approved (amended by ADR 0013: a
      changed definition withholds that item, not its server), and the
      server's last successful check recent
      enough (section 4); then authorisation through `@fundusstack/authz`
      against the platform's authorisation API, uncached, with the
      consistency of ADR 0001 §8: `gateway#admitted` and the item's
      permission, so approval and every kill switch are part of the
      decision;
   7. `Mcp-Param-*` headers and, where on, arguments validated against the
      pinned input schema (section 7.4);
   8. connection to the target system resolved (section 6.5);
   9. audit attempt written (section 8.1);
   10. request translated and forwarded with the limits of section 7;
   11. audit record finalised with its event in one transaction;
   12. response returned.

   List methods run steps 1 to 6 for the items of the virtual server and
   return only those that pass. `resources/list` and
   `resources/templates/list` then resolve the connection (step 8) of each
   permitted server and fetch its list on a cache miss (section 4.6); a
   server that cannot be reached is left out and named in the result's
   `_meta`. Steps 6 to 8 run again on every retry of a
   multi-round-trip request, so a kill switch or a revoked grant stops a
   call between two rounds.

7. **Notifications from upstream servers** on a request's stream:
   `notifications/progress` is passed through to the client;
   `notifications/message` (logging) and anything else is dropped.
8. **Cancellation.** Closing the response stream cancels the request, as
   the transport defines. When the client's stream closes, the gateway
   closes the upstream stream of that request.

### 3. Names and identities

1. **Tools and prompts** are exposed as `<serverPrefix>__<name>`, for
   example `jira__create_issue`.
2. The **server prefix** is set when the server is registered: it starts
   with a lowercase letter, then lowercase letters, digits and `-`, 1 to
   20 characters, no `__`, unique per tenant, and immutable afterwards,
   because clients and saved agent configurations refer to the exposed
   names.
3. Exposed names MUST be at most 64 characters and match
   `^[a-zA-Z0-9_-]+$` (some clients reject dots). When an upstream name does
   not fit, the gateway derives a fitting name (invalid characters replaced
   by `_`, shortened, with the first 8 hex characters of the SHA-256 of the
   upstream name appended; on a collision within the server, a longer part
   of the hash). The derived name is shown in the console.
4. **The mapping is stored, not parsed.** For every item the gateway stores
   the exposed name, the upstream server and the upstream name, per tenant.
   A stored exposed name is never derived again, so it stays stable. A
   request is resolved by looking up the exposed name among the items of
   the virtual server, never by splitting it at `__`.
5. **Resources** keep URIs. The gateway exposes a resource or a resource
   template as `<serverPrefix>+<upstream URI>`, prefixing the URI's scheme
   (`https://wiki/x` → `jira+https://wiki/x`). The result is a valid URI,
   and template expressions (`{path}`) stay intact. The gateway resolves the
   prefix through the stored prefix table and checks that the server
   belongs to the virtual server.
6. **Identities in results** are translated back to the exposed form where
   a client can use them in a later request: resource URIs in
   `resources/list`, `resources/templates/list` and `resources/read`
   results, and resource links and embedded resources in tool and prompt
   results. URIs of servers outside the virtual server are not rewritten
   and cannot be read through it.
7. `completion/complete` is routed by `params.ref`: a `ref/prompt` through
   the prompt mapping, a `ref/resource` through the resource prefix.

### 4. Discovery, caching and hash pinning

1. **Authorisation results are never cached.**
2. **Tools and prompts are served from the pinned catalog** in PostgreSQL,
   not from a live upstream list: a client sees exactly the approved
   definitions. Pinning is per tool and per prompt (FUN-72): the hash is
   SHA-256 over the canonical JSON (RFC 8785) of every field of the
   definition except the cache hints, so a change to the description,
   either schema or the annotations counts. ~~A changed definition puts its
   whole server into pending re-approval, as ADR 0001 §4 defines: every
   request to that server answers `-31002` until it is approved again.~~
   **Amended by [ADR 0013](./0013-tool-definition-pinning.md)** (product
   owner decision of 2026-12-01): a changed or added definition withholds
   that tool or prompt only, which answers `-31002` until its own approval
   request is approved; the rest of the server keeps working. Nothing is
   normalised before hashing, and a call whose tool changes while it runs
   does not return its result.
3. **Change detection** runs for every approved server
   - on upstream list change notifications: the gateway keeps one
     `subscriptions/listen` stream per approved server, asking for
     `toolsListChanged`, `promptsListChanged` and `resourcesListChanged`.
     The stream uses the server's discovery credential (set at registration;
     none when the server lists without authentication). One instance holds
     the stream of a server at a time, through a lease in PostgreSQL; the
     holder reconnects with exponential backoff, and another instance takes
     the lease over when it expires;
   - periodically, by default every 5 minutes, configurable in
     `fundus.config.yaml`.

   A check always fetches every page of a fresh list, ignoring the upstream
   cache hints, and compares each definition with its pinned hash. A changed
   definition emits `mcp_gateway.tool_definition_changed` or
   `mcp_gateway.prompt_definition_changed`; a definition that disappeared
   emits the same event with `change: removed`, and the item is no longer
   served. A new item waits for approval.

4. **A failing check does not leave definitions unverified.** A server's
   tools and prompts are listed and called only while its last successful
   check is at most two check intervals old (10 minutes by default); after
   that, requests to it answer `-31005` and its items leave the lists until
   a check succeeds. A definition can therefore change unnoticed for at
   most two check intervals; calls in that window go out under the pinned
   name and are validated against the pinned schema. This is accepted.
5. **Cache hints to clients.** Every result that carries cache hints
   carries `ttlMs` and `cacheScope`. Filtered lists (`tools/list`,
   `prompts/list`, `resources/list`, `resources/templates/list`) and
   `server/discover` are `private`, with a `ttlMs` of at most the check
   interval. `resources/read` is `private` with `ttlMs: 0`.
6. **Resource lists** are dynamic and not pinned. The gateway caches an
   upstream `resources/list` or `resources/templates/list` page for the
   `ttlMs` the upstream server announces, capped at the check interval; a
   page without `ttlMs` is not cached. The key is tenant, server, method
   and the parameters that affect the result, the cursor included. A page
   the upstream server marks `public` is shared by the tenant's principals
   with access to that server; a `private` page, or one without
   `cacheScope`, is also keyed by the credential used (and with it the
   principal). Nothing is shared across tenants. An upstream
   `notifications/resources/list_changed` clears the server's entries, and a
   change of a person's connection clears theirs. Cursors handed to clients
   are bound to the same key. Resource contents are never cached.

### 5. Multi-round-trip requests

1. **Elicitation is supported in the first release.** When an upstream
   server answers `tools/call`, `prompts/get` or `resources/read` with an
   `input_required` result, the gateway inspects each input request:
   - `elicitation/create` in a mode the client declared: relayed unchanged;
   - `sampling/createMessage`: relayed only when the principal holds
     `server#sample` of that server and the client declared sampling;
   - `roots/list`, and any type the client did not declare or the principal
     may not answer: not relayed. The call ends with `-31007` (section 9),
     naming what the server asked for.
2. **Sealed state.** The client receives the gateway's own `requestState`,
   never the upstream one. It is sealed with AEAD (a key from
   `fundus.config.yaml`, rotated with an overlap) and holds: tenant,
   principal, client, virtual server, method, exposed item, a SHA-256 of
   the arguments, upstream server, the upstream `requestState`, the keys and
   types of the input requests, the audit call id, the round number, a
   one-time id and an expiry. Any instance can continue the call; no
   instance keeps it in memory.
3. **A retry** MUST use a new JSON-RPC id (protocol rule). The gateway
   verifies the seal and the expiry, compares every bound value with the
   retry's JWT and body, and takes the call over from `awaiting_input` with
   the one-time id (section 8.1); a second use is rejected, because the
   protocol does not guarantee single use and a replayed round could repeat
   a side effect. It then checks every answer in `inputResponses`:
   - exactly the relayed keys, each answer of the type that was asked;
   - an elicitation answer has `action` `accept`, `decline` or `cancel`, and
     an accepted form answer is validated against the requested schema
     relayed in that round (kept with the waiting call);
   - before a sampling answer is forwarded, `server#sample` is checked
     again;
   - the answer to the gateway's own "Connect your account" elicitation
     (section 6.5) is consumed by the gateway and never forwarded; on
     `decline` or `cancel` the call ends with `-31004` and its link.

   A state or answer that fails any check answers `-32602` and ends the
   call as `denied`. Then steps 6 to 8 of section 2.6 run again before the
   upstream retry.

4. **Bounds.** At most 5 rounds per call and an expiry of 10 minutes per
   round; the whole call ends after 30 minutes. All three are operator
   settings in `fundus.config.yaml`.
5. **Audit of input.** The call's record notes for every input request: its
   type, for elicitation the mode and the field names of the requested
   schema (form) or the host of the URL (url), and whether it was accepted,
   declined or cancelled. Answers are never stored. A refused sampling
   request is recorded as refused.

### 6. Upstream connections

1. **Transport.** The upstream client speaks MCP 2026-07-28 over
   Streamable HTTP. A server that does not support this version is rejected
   at registration with a message naming the supported version.
2. **The upstream request is built, not copied.** The gateway translates
   the validated body (upstream name or URI, the upstream `requestState`)
   and generates every upstream header from it: `MCP-Protocol-Version`,
   `Mcp-Method`, `Mcp-Name` (Base64-encoded where the transport requires),
   `Mcp-Param-*`, `Content-Type`, `Accept`, a child trace context and the
   credential of the target system. `_meta` carries the protocol version,
   the gateway as `clientInfo` and only the capabilities the gateway will
   relay (section 5.1); the client's progress token is kept, every other
   `_meta` key is dropped.
3. **No token passthrough.** The client's `Authorization` header, its
   cookies and every other client header are never forwarded.
4. **Address checks (SSRF).** Network restrictions to internal systems are
   the customer's firewalls; the gateway exists to reach them and does not
   block private addresses. It adds only a fixed, non-configurable block
   list of addresses next to it:
   - cloud metadata endpoints (`169.254.169.254`, `fd00:ec2::254`) and,
     with them, all of link-local (`169.254.0.0/16`, `fe80::/10`);
   - loopback (`127.0.0.0/8`, `::1`) and the unspecified addresses
     (`0.0.0.0`, `::`);
   - the gateway's own PostgreSQL, Valkey and SpiceDB and the platform's
     internal API, from `fundus.config.yaml`, resolved at start and again
     every minute.

   Rules for every outbound connection to an upstream server or a target
   system's OAuth endpoints (registration probe, discovery, the
   `subscriptions/listen` stream, calls, token requests):
   - the check runs on the **exact address dialled**, in the connection's
     DNS lookup: every address a lookup returns is checked and forbidden
     ones are removed before the connector picks one; IP literals in the
     URL are checked without DNS; IPv4-mapped IPv6 addresses are checked as
     IPv4. DNS rebinding between check and connect is therefore not
     possible;
   - pooled connections were checked when they were opened; pools are
     dropped when the resolved protected addresses change;
   - **redirects** are followed only to the approved origin of the server
     (same scheme, host and port), only as `307` or `308` (method and body
     preserved), at most 3 times, each hop checked the same way. Any other
     redirect is an upstream error, so credentials, arguments and answers
     reach only the approved origin;
   - upstream URLs use `https`; `http` is allowed only when the operator
     enables it in `fundus.config.yaml`.

   `isForbiddenAddress` of `@fundusstack/events-server` is the starting
   point; the address check and the checked connection are built there or in
   a new `@fundusstack` package, not in the gateway.

5. **Missing connection.** When an item needs a personal connection to the
   target system that the person does not have, or the target system
   rejects the stored credential:
   - on `tools/call`, `prompts/get` and `resources/read` from a client that
     declared URL-mode elicitation, the gateway itself answers
     `input_required` with a URL-mode elicitation carrying a "Connect your
     account" link, and sealed state as in section 5. Accepting means only
     consent; on the retry the gateway checks the connection again and asks
     again while it is missing, within the bounds of section 5.4;
   - otherwise (other methods, or clients without URL-mode elicitation) it
     answers `-31004` carrying the same link.

   The link opens the console with a single-use connect id bound to tenant
   and principal. The console creates the connection only for the signed-in
   principal it is bound to and refuses it for anyone else.

### 7. Limits and validation

1. **Call timeout** 60 seconds and **response size limit** 10 MB by
   default, per upstream request (one round). Holders of
   `mcp_gateway.manage_servers` MAY change both per server, up to an
   operator maximum in `fundus.config.yaml`. The size is counted on the
   bytes received and on the decoded bytes, streamed messages included.
2. **Request body limit** 1 MB by default, set by the operator (`413`
   above it).
3. **The platform proxy must not cut calls short.** Today it ends every
   forwarded request after its own `proxyTimeout` (30 seconds by default)
   and does not pass a client disconnect on. Before the endpoint ships, the
   platform MUST honour a longer timeout for the MCP path (at least the
   gateway's operator maximum) and close the product request when the
   client goes away, also before response headers arrive. Both are
   verified through the tenant origin.
4. **Argument validation** is on by default: `tools/call` arguments are
   validated against the pinned input schema before forwarding, and a
   failure answers `-32602` with the failing paths. Holders of
   `mcp_gateway.manage_servers` MAY switch it off per server. Pinned
   schemas are untrusted input: only local `$ref`s are resolved, never
   remote ones, and a schema above 256 KB or 32 levels of nesting is
   refused at approval. A schema is compiled once per pinned hash. The JSON
   Schema validator is a runtime dependency justified in the implementing
   pull request (G-0013 §4.9).
5. Changing a server's timeout, size limit or argument validation emits
   `mcp_gateway.server_updated` with the old and new values.

### 8. Audit and events

1. **The unit is the logical call**, across all its rounds, kept as one
   audit row with a state:

   | State            | Meaning                                                                   |
   | ---------------- | ------------------------------------------------------------------------- |
   | `in_flight`      | an upstream request is running; written before the first one goes out     |
   | `awaiting_input` | `input_required` returned to the client; holds round, one-time id, expiry |
   | final            | one of the outcomes of 8.4, with the call's one `FundusEvent`             |

   Every transition is a conditional update on the expected state (and, for
   a retry, the one-time id), so exactly one of retry, expiry, disconnect,
   refusal and completion wins, and only the winner writes the final state.
   The final state and the event (`source: "fundus-mcp-gateway"`,
   `tenantId`) are written in one transaction. The final response is sent
   to the client only after that transaction committed; on a stream, the
   last message is held until then.

2. **Refusals.** A refusal before any upstream request (approval, kill
   switch, permission, arguments, missing connection) writes a final row
   and its event in one transaction. A refusal after one (on a retry, or a
   refused input request) finalises the existing row as `denied`. Protocol
   errors before the item is known (headers, unknown items) are not audited
   as calls; they appear in the access log.
3. Events:

   | Method                | Allowed                            | Refused                         |
   | --------------------- | ---------------------------------- | ------------------------------- |
   | `tools/call`          | `mcp_gateway.tool_called`          | `mcp_gateway.tool_denied`       |
   | `prompts/get`         | `mcp_gateway.prompt_retrieved`     | `mcp_gateway.prompt_denied`     |
   | `resources/read`      | `mcp_gateway.resource_read`        | `mcp_gateway.resource_denied`   |
   | `completion/complete` | `mcp_gateway.completion_requested` | `mcp_gateway.completion_denied` |

   A tool call that went through in observe mode although `tool#call` did not
   hold is a `mcp_gateway.tool_called` with `data.wouldHaveBeenDenied: true`
   (ADR 0001 §7).

4. The record holds who (pseudonymised), the client, virtual server,
   server, item, method, rounds, input requests (section 5.5), outcome
   (`succeeded`, `failed`, `denied`, `timed_out`, `cancelled`, `abandoned`,
   `unknown`), the error code, duration and sizes. It does **not** hold
   arguments, results or answers in the first release.
5. **Calls that do not end cleanly.** A client disconnect finalises the call
   as `cancelled`. A sweeper finalises rows still `awaiting_input` after
   their expiry as `abandoned` (the upstream round had ended), and rows
   still `in_flight` after the maximum call duration as `unknown` (the
   upstream request may have run). If finalising fails after the upstream
   server answered, the client receives `-32603` saying that the call may
   have been executed and must not be repeated blindly, and the sweeper
   finalises the row later. So every call that reached a target system has
   a record.
6. List methods are discovery, not access to a target system; they are not
   audited as calls.

### 9. Errors: no dead ends

Every refusal says what happened and what the person can do next, in the
JSON-RPC `message` (human-readable) and in `data` (machine-readable: a
`reason` code and, where there is one, a `url`). There is no access-request
workflow in the first release.

| Situation                                | Code     | Next step in the message                                          |
| ---------------------------------------- | -------- | ----------------------------------------------------------------- |
| Headers disagree with the body           | `-32020` | none (a client defect)                                            |
| Unsupported method                       | `-32601` | none                                                              |
| Unknown item, invalid arguments or state | `-32602` | the failing argument paths, where there are some                  |
| Missing permission                       | `-31001` | which permission is missing and a link to the item in the catalog |
| Item or server awaiting approval         | `-31002` | that it awaits approval by an administrator                       |
| Stopped by the kill switch               | `-31003` | that an administrator stopped it; no reason, no name, no scope    |
| Missing connection                       | `-31004` | the "Connect your account" link (section 6.5)                     |
| Upstream unreachable or timed out        | `-31005` | that the target system did not answer, and to try again later     |
| Upstream response too large              | `-31006` | that the answer exceeded the limit, and to narrow the request     |
| Input request not allowed                | `-31007` | what the server asked for and why it was not passed on            |
| Call could not be recorded               | `-32603` | that the call may have run, and to check the target system first  |

**Disclosure.** SpiceDB decides (ADR 0001); when it refuses, the gateway
reads the item's state in PostgreSQL to choose the message, with the
precedence kill switch, approval, permission. The messages name items of
the caller's tenant only: every lookup is scoped by `tenantId`, so an item
of another tenant is indistinguishable from an unknown one. Within the
tenant, an item the caller may not use stays hidden from lists, but calling
it by name answers which permission is missing, with a link to the catalog
where the item is visible anyway. This replaces the sentence of ADR 0001 §3
that a denied `tools/call` is answered like an unknown tool, because the
product owner chose "no dead ends" over hiding items the catalog already
shows.

Errors and tool results of the upstream server (`isError: true`) are passed
through unchanged. The codes are part of `@fundusstack/mcp-gateway-contracts`.

## Consequences

- The MCP endpoint is an ordinary documented operation: the snapshot, the
  coverage gate and route middleware apply to it, and its Cucumber features
  prove its HTTP statuses. The JSON-RPC codes, multi-round-trip requests and
  the address checks are proven by scenarios against a stub upstream server.
- No per-client state in memory: any instance can serve any request. The
  audit rows with their states and one-time ids and the listener leases live in
  PostgreSQL; the rest of a call's state travels sealed with the client.
- Serving tools and prompts from the pinned catalog makes discovery fast and
  makes "nothing changes silently" hold for what clients see. The price is a
  detection window of one check interval, and servers whose checks keep
  failing lose their tools until a check succeeds.
- **Dependencies before the endpoint ships:**
  - the platform proxy needs a configurable timeout for the MCP path and
    must propagate client disconnects (section 7.3), in `fundusstack`;
  - the address check and the checked connection go into a `@fundusstack`
    package before the upstream client is built (section 6.4).
- Clients and upstream servers must speak MCP 2026-07-28. If vendor servers
  lag behind, an adapter for older upstream versions (sessions and
  server-to-client requests on the upstream side only) is a follow-up; it
  would not change the client side.
- No `subscriptions/listen` for clients in the first release: cache hints
  are their only change signal. Adding it, as ADR 0001 §3 already allows,
  is an amendment of this ADR.
- New event types: `prompt_definition_changed`, `prompt_retrieved`,
  `prompt_denied`, `resource_read`, `resource_denied`,
  `completion_requested`, `completion_denied` and `server_updated`, added to
  the README and to the contracts package.
- Decisions taken as the more restrictive option and open to revision:
  - all of link-local is blocked;
  - `http` upstreams need the operator's consent;
  - redirects only within the approved origin, `307`/`308`, at most 3;
  - request body limited to 1 MB;
  - `Origin` checked in the gateway as well;
  - `roots/list` never relayed, upstream log messages dropped;
  - every sealed state usable once, at most 5 rounds;
  - servers with failing checks stop serving tools and prompts;
  - ~~a changed definition blocks its whole server (ADR 0001 §4);~~
    replaced by ADR 0013: a changed definition withholds that item only;
  - arguments, results and answers not stored in the audit;
  - the server prefix is immutable;
  - only protocol version 2026-07-28 is accepted.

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
- **Forwarding the client's headers to the upstream server:** simpler, but
  they name the exposed item, not the upstream one, and could carry the
  client's credential. The upstream request is built from the translated
  body.
- **Dots as separator (`jira.create_issue`):** rejected by some clients.
  **Parsing names at the separator:** breaks on upstream names containing
  `__` and on shortened names; a stored mapping does not.
- **Resource URIs as `mcp-gateway://<prefix>/<encoded URI>`:** encoding
  the whole URI breaks template expressions; prefixing the scheme keeps
  them.
- **Serving live upstream lists, cached by `ttlMs`:** fresher, but a
  changed definition would reach clients before it is detected and
  approved.
- **Passing the upstream `requestState` through:** no state of our own, but
  the gateway could not bind a retry to the person, item and arguments it
  admitted, nor stop a replay.
- **A configurable allow-list of upstream networks:** duplicates the
  customer's firewalls and fails in the first installation; a small fixed
  block list protects what only the gateway can know about.
- **Refusing elicitation in the first release:** simpler, but vendor
  servers use it for confirmations and the missing-connection flow needs it.
- **Denials answered like unknown items** (the first wording of ADR 0001):
  hides an item from a person who can see it in the catalog and leaves them
  without a next step.
- **Denials as tool results (`isError: true`):** visible to the model, but
  they would look like answers of the target system in the audit and in
  clients; a JSON-RPC error with a human-readable message is unambiguous.
- **Writing the audit only after the call:** one write less, but a crash or
  a failed write would leave an executed call without a record.
- **No argument validation:** less latency, but the pinned schema is the
  approved contract, and calls outside it should not reach the target
  system.
