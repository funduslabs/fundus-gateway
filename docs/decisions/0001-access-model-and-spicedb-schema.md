# 0001: Access model and SpiceDB schema fragment

- Status: accepted
- Date: 2026-12-01
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §7,
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §6,
  [G-0014](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0014-event-type-names.md)
- Amended by: [ADR 0002](./0002-mcp-proxy-design.md) (§3: a refused `tools/call` names what is missing; `subscriptions/listen` for clients is deferred),
  [ADR 0009](./0009-server-approval-and-status.md) (§4: a changed definition no longer blocks the whole server; changes are approved per tool and prompt, FUN-72),
  [ADR 0013](./0013-tool-definition-pinning.md) (§3: the proxy reads the pin of each tool, not a server-wide re-approval state),
  [ADR 0015](./0015-mcp-endpoint.md) (§3, §5: `ping` is no method of MCP 2026-07-28);
  amended on 2026-12-03 (§2, §4, §6, §7: states for everyone are relationships to the tenant's
  gateway, not wildcards, which the platform refuses; FUN-88, FUN-107)

## Context

For every MCP request, the gateway decides whether a person may use a tool,
prompt or resource of a server. It must also be able to stop a server, a tool
or a person immediately. G-0011 §7 makes SpiceDB the authority, reached only
through the platform's authorisation API, with a schema fragment per product
in `<slug>-contracts`. G-0012 §6.6 adds tenant-wide permissions that are given
through roles. It also allows a product's per-object permissions to subtract
an exclusion for an immediate stop, as long as the product's ADR documents
it. This is that ADR.

Before this ADR, the sources disagreed on naming. This repository's
`AGENTS.md` said `<snake_resource>:<action>`, the conventions said
`<slug>/<definition>#<permission>`, and G-0012 said `<namespace>.<name>`.
Several questions were also open: whether grants work on a tool or on a
server, which subjects receive them, where a person's kill switch lives, how
observe mode behaves, and which ZedTokens are kept.

The gateway speaks MCP `2026-07-28`, the stateless revision. It has no
`initialize` handshake (`server/discover` replaces it). Change notifications
arrive on a `subscriptions/listen` stream. A server that needs more input
answers with an `input_required` result, and the client retries the request
(multi round-trip requests).

## Decision

### 1. Two kinds of permissions, named differently

**Tenant-wide permissions** are declared in the manifest, given through roles
in the platform (G-0012 §6.6) and named `mcp_gateway.<verb>_<noun>`. In the
composed schema each becomes `tenant#mcp_gateway_<verb>_<noun>`.

| Permission                     | Allows                                                                                                                                         |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `mcp_gateway.use`              | Use the gateway at all. The platform adds it implicitly and its proxy checks it on every request; every MCP permission below also requires it. |
| `mcp_gateway.manage_servers`   | Register, change and remove servers and virtual servers, and grant and revoke access to their tools, prompts, resources and sampling.          |
| `mcp_gateway.approve_servers`  | Approve or reject servers and tool or prompt definitions (also after a change), and switch observe mode on or off.                             |
| `mcp_gateway.read_audit`       | Read and export the pseudonymised audit log.                                                                                                   |
| `mcp_gateway.reidentify_audit` | Request or approve a re-identification (four eyes, ADR 0003).                                                                                  |
| `mcp_gateway.use_kill_switch`  | Stop and release a server, tool, prompt or person.                                                                                             |

`manage_servers` and `approve_servers` are separate, and one person may hold
both. Console rights are tenant-wide in the first release. They are checked
through the per-object permissions `server#manage`, `server#approve`,
`server#stop` and `gateway#stop`, which today only point to the tenant
permission. Per-server delegation can therefore be added later as a relation,
without changing any check. The console permissions do not include
`mcp_gateway.use` in SpiceDB. Console API requests still need it, because
they pass the platform proxy, which checks `use` for every request to the
product.

**Per-object permissions** exist only in the schema fragment, named
`mcp_gateway/<definition>#<permission>`, for example `mcp_gateway/tool#call`.
They are never given through roles; the gateway writes their relationships.

Event types follow G-0014: `mcp_gateway.<snake_resource>_<past_tense>`.

### 2. The fragment

The fragment ships in `@fundusstack/mcp-gateway-contracts` (FUN-105). Every
definition has `relation tenant: tenant`, and every permission ends with
`& tenant->member` (G-0011 §7.4.6). Ids are `createId` prefixed ids and
globally unique; the one `mcp_gateway/gateway` object of a tenant uses the
tenant id.

```zed
/** The gateway of one tenant; its id is the tenant id. blocked is the kill switch for a person: it stops all their requests through the gateway. */
definition mcp_gateway/gateway {
  relation tenant: tenant
  relation blocked: user | service_account

  /** May use the gateway and is not stopped: checked on every MCP request. */
  permission admitted = (tenant->mcp_gateway_use - blocked) & tenant->member
  /** Stop a person and release them again. Tenant-wide in the first release. */
  permission stop = tenant->mcp_gateway_use_kill_switch & tenant->member
}

/** An MCP server registered in the gateway, with the grants that cover all its tools, prompts and resources. */
definition mcp_gateway/server {
  relation tenant: tenant
  /** Exactly one: the gateway of the server's tenant. Without it the server is unavailable. */
  relation gateway: mcp_gateway/gateway
  /** Set while the server is approved, to the gateway of its tenant; removed when it is blocked or its URL changes. */
  relation approved: mcp_gateway/gateway
  /** Kill switch for the server, to the gateway of its tenant. */
  relation blocked: mcp_gateway/gateway
  /** Observe mode, to the gateway of its tenant: tool calls are evaluated and logged, not enforced. */
  relation observed: mcp_gateway/gateway
  /** Grant on every approved tool of the server, including tools added later. */
  relation tool_grantee: user | service_account | team#member | team#all_members
  /** Grant on every approved prompt of the server, including prompts added later. */
  relation prompt_grantee: user | service_account | team#member | team#all_members
  /** Grant on the resources of the server. */
  relation resource_grantee: user | service_account | team#member | team#all_members
  /** Grant to answer sampling requests of the server; nobody holds it until it is granted. */
  relation sampling_grantee: user | service_account | team#member | team#all_members

  /** Approved, not stopped, and the person admitted: the precondition of every MCP operation on the server. */
  permission available = (approved.all(admitted) - blocked->admitted) & gateway.all(admitted) & tenant->member
  /** Observe mode is on, for everyone the gateway admits. */
  permission observing = observed.all(admitted) & gateway.all(admitted) & tenant->member
  /** List and read the server's resources, receive their change notifications and complete their templates. */
  permission read_resources = resource_grantee & available & tenant->member
  /** Pass the server's sampling requests to the person's client. */
  permission sample = sampling_grantee & available & tenant->member
  /** Change the server, its tools, prompts and grants. Tenant-wide in the first release. */
  permission manage = tenant->mcp_gateway_manage_servers & tenant->member
  /** Approve the server and its definitions, set observe mode. Tenant-wide in the first release. */
  permission approve = tenant->mcp_gateway_approve_servers & tenant->member
  /** Stop and release the server, its tools and prompts. Tenant-wide in the first release. */
  permission stop = tenant->mcp_gateway_use_kill_switch & tenant->member
}

/** A tool of a server. */
definition mcp_gateway/tool {
  relation tenant: tenant
  /** Exactly one: the server that serves the tool. */
  relation server: mcp_gateway/server
  /** Set while the tool's pinned definition is approved, to the gateway of its tenant. */
  relation approved: mcp_gateway/gateway
  /** Kill switch for the tool, to the gateway of its tenant. */
  relation blocked: mcp_gateway/gateway
  /** Grant on this tool. */
  relation grantee: user | service_account | team#member | team#all_members

  /** Approved and not stopped, on an available server. */
  permission available = (approved.all(admitted) - blocked->admitted) & server.all(available) & tenant->member
  /** Granted and available: the permission evaluated for every tools/call. */
  permission call = (grantee + server.all(tool_grantee)) & available & tenant->member
  /** What the gateway enforces: call, or available while the server is in observe mode. */
  permission admit = (call + (available & server.all(observing))) & tenant->member
}

/** A prompt of a server. */
definition mcp_gateway/prompt {
  relation tenant: tenant
  /** Exactly one: the server that serves the prompt. */
  relation server: mcp_gateway/server
  /** Set while the prompt's pinned definition is approved, to the gateway of its tenant. */
  relation approved: mcp_gateway/gateway
  /** Kill switch for the prompt, to the gateway of its tenant. */
  relation blocked: mcp_gateway/gateway
  /** Grant on this prompt. */
  relation grantee: user | service_account | team#member | team#all_members

  /** Approved and not stopped, on an available server. */
  permission available = (approved.all(admitted) - blocked->admitted) & server.all(available) & tenant->member
  /** Granted and available: list and get the prompt and complete its arguments. */
  permission get = (grantee + server.all(prompt_grantee)) & available & tenant->member
}
```

**Fail closed.** Every positive condition is an intersection, so a missing
relationship denies access:

- The person kill switch is subtracted inside `gateway#admitted`, and a
  server is available only through its gateway. A server without a `gateway`
  link is unavailable. A naive `- gateway->blocked` would subtract an empty
  set and let a stopped person through.
- Parent links use intersection arrows (`.all()`). An object with no parent
  is unavailable. If a tool were linked to two servers, both would have to
  agree, so it could not take its availability from one server and a grant
  or observe mode from the other. `.all()` does not enforce exactly one
  parent, though. That is a write rule:
- The parent links (`tenant`, `gateway`, `server`) are written only by the
  gateway's repository layer (one exception: migration 0018 `touch`es the
  links again with the values of the PostgreSQL rows, because the platform
  had refused the messages that created them; see the amendment below). They are written once, in the outbox batch that
  creates the object, from its tenant-filtered PostgreSQL record, using
  `create` rather than `touch`. The object's id is fresh (`createId`), so no
  earlier link can exist, and no code path writes a parent link later. The
  parent in SpiceDB is therefore the same server the proxy forwards to.
- The contract tests read the relationships back and assert that every
  server, tool and prompt has exactly one `tenant` link and one parent, both
  in the same tenant. A malformed graph is a bug that fails the build; it is
  never served.

States that hold for everyone (`approved`, `blocked` on an object,
`observed`) are relationships to the tenant's gateway
(`server:<id>#approved@mcp_gateway/gateway:<tenant id>`), read through it:
`approved.all(admitted)` holds for everyone the gateway admits, and
`blocked->admitted` takes the object away from all of them. No relationship
of the gateway has a wildcard subject, and neither does any grant: access
for everyone is a grant to a team.

_Amendment of 2026-12-03 (FUN-88, FUN-107):_ these states were first written
with the wildcards `user:*` and `service_account:*`, as the platform does
for its own `product#principal`. The platform's relationship API refuses
wildcard subjects from a product (its `SubjectRef` pattern has no `*`), so
on a real platform no approval, kill switch of a server or tool, or
anything batched with them reached SpiceDB; the fake platform of
`@funduslabs/testing` accepted them, which hid it. The gateway subject
keeps the fail-closed rules: the positive `approved` is an intersection
arrow, so every `approved` link must name a gateway that admits the person,
and a link to another tenant's gateway (which the platform refuses anyway)
admits nobody; `observed` is read through the server permission
`observing` the same way. Migration 0018 sets aside every relationship write
still pending, queues the pending revocations and releases again first,
and then re-queues every relationship the gateway writes from what
PostgreSQL holds, in this form.

### 3. What each MCP request checks

Default-deny: what a person may not use, they do not see.

Every request is resolved first. The tenant comes from the verified JWT. The
virtual server comes from the route, and it is loaded with the tenant filter.
Tools, prompts and resource servers are loaded through that virtual server
from tenant-filtered PostgreSQL records. Only then are they evaluated
(G-0011 §7.4.7). A name that does not resolve is treated like a denial.

| MCP request                                                     | Checked permission                                                                                                                            |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| every request, including `server/discover`                      | `gateway#admitted` (has `mcp_gateway.use`, not stopped)                                                                                       |
| `tools/call`                                                    | `tool#admit` enforced; `tool#call` evaluated in the same batch for the audit record                                                           |
| `tools/list`                                                    | the virtual server's tools for which `tool#admit` holds                                                                                       |
| `prompts/get`, `prompts/list`                                   | `prompt#get`                                                                                                                                  |
| `resources/list`, `resources/templates/list`, `resources/read`  | `server#read_resources` of the server that serves the resource                                                                                |
| `subscriptions/listen`                                          | `gateway#admitted` to open and again before every notification; see below                                                                     |
| `completion/complete`                                           | `prompt#get` of the referenced prompt, or `server#read_resources` of the server that serves the referenced resource; no permission of its own |
| `input_required` result asking for sampling                     | `server#sample`; without it the gateway answers the request with an error and does not forward the sampling request to the client             |
| `input_required` result asking for elicitation                  | none of its own                                                                                                                               |
| `input_required` result asking for anything else (`roots/list`) | not supported in the first release; answered with an error                                                                                    |
| retry of a request with the answers to `input_required`         | bound to its original request and checked again; see below                                                                                    |

Checks run on every request, and the gateway keeps no cache. A `tools/call`
costs one `POST /authz/evaluations` with a batch of three: `gateway#admitted`,
`tool#admit` and `tool#call`. Lists use `GET /authz/resources`, intersected
with the tenant-filtered SQL selection of the virtual server, or a SQL page
plus one evaluation batch (G-0011 §7.4.8). A denied `tools/call` gets the
same answer as an unknown tool (amended by ADR 0002 §9: the refusal names
what is missing).

**Subscriptions.** A subscription to a resource URI is authorised with
`server#read_resources` of the server that serves it, before it is
acknowledged; an unauthorised URI is rejected, not silently dropped. Before
every notification the gateway checks `gateway#admitted` and the permission
behind it again:

- a resource change needs `server#read_resources`;
- a tool list change needs `tool#admit` on at least one tool of that server
  in the virtual server;
- a prompt list change needs `prompt#get` on at least one prompt of it.

Notification types not listed here are not forwarded.

**Multi round-trip requests.** When the gateway forwards an
`input_required` result, it records a continuation with the following
fields: the principal of the JWT, the tenant, the virtual server, the
upstream server and item, the original operation, and the input types
requested. A retry is accepted only from the same principal, and only with
answers to those input types. It goes to the recorded upstream, not to a
route resolved again. The retry is checked like a new request with the
original operation's permission. Answers to a sampling request also need
`server#sample` again before they are forwarded upstream.

**Approval in PostgreSQL first.** The proxy loads the upstream server's
PostgreSQL record for every forwarded request and for every discovery result.
Unless that record is approved and not pending re-approval, the request fails
closed and nothing of that server is listed. This happens before SpiceDB's
answer is used. The proxy also compares the definition hash of every tool and
prompt it forwards with the pinned hash. A mismatch fails the request closed
(section 4). (Amended by ADR 0013: "pending re-approval" is a state of the
changed tool or prompt, not of its server; its siblings stay available.)

### 4. Grant granularity and approval

Tools and prompts can be granted on a single item (`tool#grantee`,
`prompt#grantee`) or on a whole server (`server#tool_grantee`,
`server#prompt_grantee`). A server grant also covers items added later, but
each one only after its definition is approved (`approved` on the item).
Resources have one grant per server; finer access stays in the target system.
Sampling has its own grant per server, and nobody holds it until a holder of
`mcp_gateway.manage_servers` grants it. Elicitation needs no grant.

Approval is pinned to a definition hash (FUN-72). A changed tool or
prompt definition does not set the whole server back (ADR 0009): the
transaction that records it marks the changed item as pending re-approval
in PostgreSQL, so the proxy withholds that item until it is approved,
enqueues the deletion of the item's `approved` relationships and emits
`mcp_gateway.tool_definition_changed` (or the prompt's). Its siblings stay
available. A new item stays unapproved and invisible until it is approved
on its own; a removed one is deleted with its relationships. A new URL of
the server is a new definition of the whole server and withdraws the
server's approval (ADR 0008 §6, ADR 0009 §4). The details of re-approval
belong to FUN-72.

Virtual servers are **not** an access boundary and have no definition in the
fragment. A virtual server is a PostgreSQL record that selects tools, prompts and
resources. Every
holder of `mcp_gateway.use` may connect to it and sees only what they are
admitted to.

Example: the Jira server, granted to a team including its subteams. The tenant
holds a license for the gateway, and every member has `mcp_gateway.use`
through the built-in `member` role.

```text
mcp_gateway/gateway:ten_a#tenant@tenant:ten_a
mcp_gateway/server:srv_jira#tenant@tenant:ten_a
mcp_gateway/server:srv_jira#gateway@mcp_gateway/gateway:ten_a
mcp_gateway/server:srv_jira#approved@mcp_gateway/gateway:ten_a
mcp_gateway/server:srv_jira#tool_grantee@team:tea_platform#all_members
mcp_gateway/tool:tol_jira_search#tenant@tenant:ten_a
mcp_gateway/tool:tol_jira_search#server@mcp_gateway/server:srv_jira
mcp_gateway/tool:tol_jira_search#approved@mcp_gateway/gateway:ten_a
```

`tol_jira_search#call` holds for every member of `tea_platform` and its
subteam `tea_eng`, but not for a user in neither team. Later the server
announces a tool `tol_jira_new`. It is not callable until its definition is
approved; after that it is, without a new grant. A grant on
`tol_jira_search` to a user of another tenant does not hold, because of
`& tenant->member`.

### 5. Subjects

Users, service accounts and teams. Like the platform's assignments, a team
grant has `includeSubteams`. Without it the subject is `team:<id>#member`;
with it the subject is `team:<id>#all_members`. Service accounts receive
grants like users, which is how an agent gets exactly the tools it needs.

Example: `prompt:pmt_jira_triage#grantee@team:tea_platform#member` reaches
the members of `tea_platform`, not those of its subteam `tea_eng`.

### 6. Kill switch

There are four scopes. Each is an exclusion that takes effect on the next
request:

| Stops                      | Relationship                                                       |
| -------------------------- | ------------------------------------------------------------------ |
| a server                   | `server:<id>#blocked@mcp_gateway/gateway:<tenant id>`              |
| a tool or a prompt         | `tool:<id>#blocked@…`, `prompt:<id>#blocked@…` (the gateway)       |
| a person (user or account) | `gateway:<tenant id>#blocked@user:<id>` or `@service_account:<id>` |

A stopped person can make no request through the gateway, not even
`server/discover`. This holds whatever they were granted, and in
observe mode too. Example:
`gateway:ten_a#blocked@service_account:sac_report_bot` stops that agent.
`tool#call` and `tool#admit` both deny it on every tool, observed or not.
There are no narrower per-person scopes; to take one tool away from a person,
revoke the grant. Releasing removes the relationship. Each stop and release
emits `mcp_gateway.kill_switch_triggered` or
`mcp_gateway.kill_switch_released` with the scope.

The kill-switch request returns only after two things have happened: SpiceDB
has applied the relationship write, and the returned ZedToken is stored in
PostgreSQL, which every instance reads (section 8). After that, "stopped" in
the console means stopped on every instance.

### 7. Observe mode

Observe mode is set per server (`server#observed`, to the tenant's gateway) by a holder of
`mcp_gateway.approve_servers`. It does not enforce grants:

- `tool#admit` holds for every available tool of the server. Calls go
  through, and `tools/list` shows all approved tools of that server.
- `tool#call` is still evaluated. An admitted call for which `call` does not
  hold is logged as `mcp_gateway.tool_called` with
  `data.wouldHaveBeenDenied: true`. `mcp_gateway.tool_denied` is emitted only
  for calls that were actually denied, for example by a kill switch.
- Approval and every kill switch stay enforced, because `admit` is built on
  `available`.
- Observe mode covers tools only. Prompts, resources and sampling of an
  observed server are always enforced. This decision can be revisited.

Example: `srv_db` is observed, and only `bob` holds a grant on
`tol_db_query`. For `dave`, `admit` holds and `call` does not, so dave's call
goes through and is flagged. For a stopped person both are false. An
unapproved tool on `srv_db` is admitted to nobody.

The planned `call_planned` permission is dropped. Observe mode is a property
of a server, not a second permission set.

### 8. ZedTokens

These rules follow G-0011 §7.4.9 and G-0012 §6.5.

- Every relationship write of the gateway goes through the outbox together
  with the data change it belongs to (G-0011 §7.4.10). This covers grants,
  approvals, observe mode, kill switches, and new servers, tools and prompts.
  The outbox applies a tenant's relationship writes in order. It stores the
  returned `Fundus-ZedToken` with each affected resource (the server, tool or
  prompt record, or the gateway record for a person). It also stores the
  token on the tenant's gateway record as the tenant's latest gateway write.
- Writes are applied in order, so that latest token is at least as fresh as
  every per-resource token of the tenant. Once the platform guarantee below
  exists, every evaluation and lookup in the call path sends it as
  `Fundus-Consistency: at-least-as-fresh=<token>`; only one token fits in a
  request. A gateway write is therefore visible on the
  next request on any instance. The console sends the token of the resource
  it shows.
- Changes to membership and to the tenant are written by the platform (team
  members, roles, deactivation, licenses). G-0011 requires full consistency
  for the reads that follow them, and the gateway cannot hold their tokens.
  The platform's authorisation API therefore has to apply that consistency
  itself for the tenant, for example by raising the requested consistency to
  its own latest membership write (follow-up in `fundusstack`).
- **Until the platform guarantees this, the call path sends
  `Fundus-Consistency: full`.** That is slower, but a person removed from a
  team or role loses access on the next request. The gateway switches to the
  tenant token once the platform release that applies it is the minimum
  platform version (`requiredPlatformVersion`). The latency target of the
  README is measured after that switch.

### 9. Events of these state changes

Each write above is a state change with a `FundusEvent`
(`source: "fundus-mcp-gateway"`, with a `tenantId`). The events are
`server_registered`, `server_approved`, `server_blocked`,
`server_observe_mode_changed`, `tool_definition_changed`, `tool_approved`,
`prompt_approved`, `permission_granted`, `permission_revoked`,
`kill_switch_triggered` and `kill_switch_released`, all with the prefix
`mcp_gateway.`. FUN-105 fixes the catalogue and the payloads.

## Consequences

- One `POST /authz/evaluations` answers a `tools/call` completely: the
  person, the grant, approval, observe mode and every kill switch.
- Approval state lives in SpiceDB as well as in PostgreSQL. The call path
  checks both. The server's approval and the pinned hashes in PostgreSQL
  close the window before the outbox applies a withdrawal, and SpiceDB makes
  default-deny hold for lists.
- Until the platform applies consistency for its own membership writes, every
  check uses full consistency, which costs latency (section 8).
- Every server, tool and prompt writes three to four relationships when it is
  created and approved: `tenant`, `server` or `gateway`, and `approved` for
  users and service accounts.
- `mcp_gateway.manage_servers` includes granting access, so its holders can
  give themselves tools. Tenants should give it to the platform team only; a
  separate permission can be split off later.
- The fragment uses intersection arrows (`.all()`), which need a SpiceDB
  version that supports them; the bundle pins one that does.
- The fragment is validated with `zed validate` against the platform's
  composed schema, with assertions for every example in this ADR and for the
  fail-closed cases (missing gateway, missing or duplicate server links).
  `@fundusstack/mcp-gateway-contracts` keeps this as a test (FUN-105).
- The platform's authorisation API needs a consistency rule for its own
  membership writes (section 8). This is a `fundusstack` follow-up, and it
  gates switching the gateway from full consistency to the tenant token.
- This repository's `AGENTS.md` and `README.md` use the names above.

## Alternatives considered

- **`call_planned` as a second permission set for observe mode:** it would
  let a tenant compare a planned set with the enforced one. But it doubles
  every grant and leaves open what is actually enforced. Observe mode per
  server is simpler and covers the rollout case.
- **Observe mode as a column in PostgreSQL only:** the call path would need
  the server record and two lookups to build `tools/list` across servers in
  different modes. In SpiceDB it is one permission (`admit`).
- **Approval only in PostgreSQL:** the gateway would intersect a SpiceDB
  lookup with a SQL filter for every list and check, and a missed filter
  would expose an unapproved tool. With approval in SpiceDB, default-deny
  holds by construction.
- **Person kill switch as `- gateway->blocked` on the server:** it fails
  open when the link is missing. Subtracting inside `gateway#admitted` and
  intersecting with it fails closed.
- **Virtual servers as an access boundary:** this would add a second place
  to grant access, which has to agree with the tool grants. Tools are what
  touch systems; the virtual server only bundles them.
- **Person kill switch per server or per tool:** in an incident there would
  be more relationships to find and release. A narrower restriction is a
  revoked grant.
- **Wildcard grants (`user:*`) for everyone in a tenant:** convenient, but
  such a grant silently includes every future user and service account. A
  team makes the audience explicit.
