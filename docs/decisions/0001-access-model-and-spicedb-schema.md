# 0001: Access model and SpiceDB schema fragment

- Status: accepted
- Date: 2026-12-01
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §7,
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §6,
  [G-0014](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0014-event-type-names.md)

## Context

The gateway decides for every MCP request whether a person may use a tool,
prompt or resource of a server, and it must be able to stop a server, a tool
or a person immediately. G-0011 §7 makes SpiceDB the authority, reached only
through the platform's authorisation API, with a schema fragment per product
in `<slug>-contracts`. G-0012 §6.6 adds tenant-wide permissions given through
roles, and allows a product's per-object permissions to subtract an exclusion
for an immediate stop, documented in the product's ADR. This is that ADR.

Before it, the sources disagreed on naming (this repository's `AGENTS.md`
said `<snake_resource>:<action>`, the conventions `<slug>/<definition>#<permission>`,
G-0012 `<namespace>.<name>`), and it was open whether grants work on a tool
or a server, which subjects receive them, where a person's kill switch
lives, how observe mode behaves and which ZedTokens are kept.

## Decision

### 1. Two kinds of permissions, named differently

**Tenant-wide permissions** are declared in the manifest, given through roles
in the platform (G-0012 §6.6) and named `mcp_gateway.<verb>_<noun>`. In the
composed schema each becomes `tenant#mcp_gateway_<verb>_<noun>`.

| Permission                     | Allows                                                                                                                      |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `mcp_gateway.use`              | Use the gateway at all (implicit for every product). Every per-object permission below requires it.                         |
| `mcp_gateway.manage_servers`   | Register, change and remove servers and virtual servers, and grant and revoke access to their tools, prompts and resources. |
| `mcp_gateway.approve_servers`  | Approve or reject servers and tool or prompt definitions (also after a change), and switch observe mode on or off.          |
| `mcp_gateway.read_audit`       | Read and export the pseudonymised audit log.                                                                                |
| `mcp_gateway.reidentify_audit` | Request or approve a re-identification (four eyes, ADR 0003).                                                               |
| `mcp_gateway.use_kill_switch`  | Stop and release a server, tool, prompt or person.                                                                          |

`manage_servers` and `approve_servers` are separate; one person may hold both.
Console rights are tenant-wide in the first release. The server definition
already carries `manage`, `approve` and `stop` as per-object permissions that
today only point to the tenant permission, so per-server delegation later adds
a relation without changing a check.

**Per-object permissions** exist only in the schema fragment, named
`mcp_gateway/<definition>#<permission>`, for example `mcp_gateway/tool#call`.
They are never given through roles; the gateway writes their relationships.

Event types follow G-0014: `mcp_gateway.<snake_resource>_<past_tense>`.

### 2. The fragment

Shipped in `@fundusstack/mcp-gateway-contracts` (FUN-105). Every definition
has `relation tenant: tenant` and every permission ends with
`& tenant->member` (G-0011 §7.4.6). Ids are `createId` prefixed ids, globally
unique; the one `mcp_gateway/gateway` object of a tenant uses the tenant id.

```zed
/** The gateway of one tenant; its id is the tenant id. blocked is the kill switch for a person: it stops all their calls through the gateway. */
definition mcp_gateway/gateway {
  relation tenant: tenant
  relation blocked: user | service_account

  /** Stop a person and release them again. */
  permission stop = tenant->mcp_gateway_use_kill_switch & tenant->member
}

/** An MCP server registered in the gateway, with the grants that cover all its tools, prompts and resources. */
definition mcp_gateway/server {
  relation tenant: tenant
  relation gateway: mcp_gateway/gateway
  /** Set while the server is approved; removed when it is rejected or its definition changed. */
  relation approved: user:* | service_account:*
  /** Kill switch for the server. */
  relation blocked: user:* | service_account:*
  /** Observe mode: tool calls are evaluated and logged, not enforced. */
  relation observed: user:* | service_account:*
  /** Grant on every approved tool of the server, including tools added later. */
  relation tool_grantee: user | service_account | team#member | team#all_members
  /** Grant on every approved prompt of the server, including prompts added later. */
  relation prompt_grantee: user | service_account | team#member | team#all_members
  /** Grant on the resources of the server. */
  relation resource_grantee: user | service_account | team#member | team#all_members
  /** Grant to answer sampling requests of the server; off by default. */
  relation sampling_grantee: user | service_account | team#member | team#all_members

  /** Approved, not stopped, and the person not stopped: the precondition of every MCP operation on the server. */
  permission available = ((approved - blocked) - gateway->blocked) & tenant->mcp_gateway_use & tenant->member
  /** List, read and subscribe to the server's resources and complete their templates. */
  permission read_resources = resource_grantee & available & tenant->member
  /** Let the server send sampling requests to the person's client. */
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
  relation server: mcp_gateway/server
  /** Set while the tool's pinned definition is approved. */
  relation approved: user:* | service_account:*
  /** Kill switch for the tool. */
  relation blocked: user:* | service_account:*
  /** Grant on this tool. */
  relation grantee: user | service_account | team#member | team#all_members

  /** Approved and not stopped, on an available server. */
  permission available = (approved - blocked) & server->available & tenant->member
  /** Granted and available: the permission evaluated for every tools/call. */
  permission call = (grantee + server->tool_grantee) & available & tenant->member
  /** What the gateway enforces: call, or available while the server is in observe mode. */
  permission admit = (call + (available & server->observed)) & tenant->member
}

/** A prompt of a server. */
definition mcp_gateway/prompt {
  relation tenant: tenant
  relation server: mcp_gateway/server
  /** Set while the prompt's pinned definition is approved. */
  relation approved: user:* | service_account:*
  /** Kill switch for the prompt. */
  relation blocked: user:* | service_account:*
  /** Grant on this prompt. */
  relation grantee: user | service_account | team#member | team#all_members

  /** Approved and not stopped, on an available server. */
  permission available = (approved - blocked) & server->available & tenant->member
  /** Granted and available: list and get the prompt and complete its arguments. */
  permission get = (grantee + server->prompt_grantee) & available & tenant->member
}
```

States that hold for everyone (`approved`, `blocked` on an object, `observed`)
are written with the wildcards `user:*` and `service_account:*`, as the
platform does for `product#principal`. Grants never use wildcards: access for
everyone is a grant to a team.

### 3. What each MCP operation checks

Default-deny: what a person may not use, they do not see.

| MCP operation                                                  | Checked permission                                                                                      |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `tools/call`                                                   | `tool#admit` enforced; `tool#call` evaluated in the same request for the audit record                   |
| `tools/list`                                                   | the tools of the virtual server for which `tool#admit` holds                                            |
| `prompts/get`, `prompts/list`                                  | `prompt#get`                                                                                            |
| `resources/list`, `resources/templates/list`, `resources/read` | `server#read_resources`                                                                                 |
| `resources/subscribe`, `resources/unsubscribe`                 | `server#read_resources`                                                                                 |
| `completion/complete`                                          | `prompt#get` for a `ref/prompt`, `server#read_resources` for a `ref/resource`; no permission of its own |
| `sampling/createMessage` (server to client)                    | `server#sample` for the session's person; denied unless granted                                         |
| `elicitation/create` (server to client)                        | none; it only occurs inside a request that was already admitted                                         |
| `initialize`, `ping`, notifications                            | none beyond `mcp_gateway.use`, which the platform proxy checks                                          |

Checks run on every request with no cache in the gateway: one
`POST /authz/evaluations` per `tools/call` (both `admit` and `call` in one
batch), and `GET /authz/resources` or a page plus one evaluation batch for the
lists (G-0011 §7.4.8). A denied `tools/call` is answered like an unknown tool.

### 4. Grant granularity

Tools and prompts are granted on a single item (`tool#grantee`,
`prompt#grantee`) or on a whole server (`server#tool_grantee`,
`server#prompt_grantee`). A server grant covers items added later, but each
only once its definition is approved (`approved` on the item, hash pinning,
FUN-72). Resources have one grant per server; finer access stays in the
target system. Sampling has its own grant per server and nobody holds it
until it is granted. Elicitation needs none.

Virtual servers are **not** an access boundary and have no definition in the
fragment. A virtual server is a PostgreSQL record that selects tools; every
holder of `mcp_gateway.use` may connect to it and sees only what they are
admitted to.

Example: the platform team's Jira server, granted to a team with its subteams.

```text
mcp_gateway/server:srv_jira#tool_grantee@team:tea_platform#all_members
mcp_gateway/tool:tol_jira_search#approved@user:*          (and service_account:*)
mcp_gateway/tool:tol_jira_search#server@mcp_gateway/server:srv_jira
```

`tol_jira_search#call` holds for every member of `tea_platform` and its
subteams. A tool `tol_jira_new` the server announces later is not callable
until its definition is approved, then it is, without a new grant.

### 5. Subjects

Users, service accounts and teams. A team grant has `includeSubteams` like the
platform's assignments: without it the subject is `team:<id>#member`, with it
`team:<id>#all_members`. Service accounts receive grants like users; that is
how an agent gets exactly the tools it needs.

Example: `prompt:pmt_jira_triage#grantee@team:tea_platform#member` reaches
the members of `tea_platform`, not those of its subteam `tea_eng`.

### 6. Kill switch

Four scopes, each an exclusion that takes effect on the next request:

| Stops                      | Relationship                                                       |
| -------------------------- | ------------------------------------------------------------------ |
| a server                   | `server:<id>#blocked@user:*` and `@service_account:*`              |
| a tool or a prompt         | `tool:<id>#blocked@…`, `prompt:<id>#blocked@…` (wildcards)         |
| a person (user or account) | `gateway:<tenant id>#blocked@user:<id>` or `@service_account:<id>` |

A stopped person can make no call through the gateway, whatever they were
granted and in observe mode too. There are no narrower per-person scopes; to
take one tool away from a person, revoke the grant. Releasing removes the
relationship. Each stop and release emits `mcp_gateway.kill_switch_triggered`
or `mcp_gateway.kill_switch_released` with the scope.

The kill-switch request returns only after its relationship write is applied
in SpiceDB, so "stopped" in the console means stopped.

### 7. Observe mode

Observe mode is set per server (`server#observed`) by a holder of
`mcp_gateway.approve_servers`, and it does not enforce grants:

- `tool#admit` holds for every available tool of the server, so calls go
  through and `tools/list` shows all approved tools of that server.
- `tool#call` is still evaluated. When it does not hold, the call is logged as
  `mcp_gateway.tool_called` with `data.wouldHaveBeenDenied: true`.
  `mcp_gateway.tool_denied` is only emitted for calls that were denied.
- Approval and every kill switch stay enforced, because `admit` is built on
  `available`.
- Observe mode covers tools only. Prompts, resources and sampling of an
  observed server are always enforced (decision that can be revisited).

The planned `call_planned` permission is dropped: observe mode is a property
of a server, not a second permission set.

### 8. ZedTokens

Following G-0011 §7.4.9 and G-0012 §6.6.5:

- Every relationship write of the gateway in a tenant (grants, approvals,
  observe mode, kill switches, new servers, tools and prompts) goes through
  the outbox with the data change it belongs to (G-0011 §7.4.10). The outbox
  applies a tenant's relationship writes in order and stores the returned
  `Fundus-ZedToken` on the tenant's gateway record (`mcp_gateway/gateway`),
  replacing the previous one.
- Every evaluation and lookup of that tenant sends it as
  `Fundus-Consistency: at-least-as-fresh=<token>`. A gateway write is
  therefore visible on the next request on any instance, and the kill switch
  needs no cache to be invalidated.
- Changes owned by the platform (team members, roles, deactivation) are not
  covered by that token; they reach the gateway within SpiceDB's
  quantisation window. Deactivating a user also revokes their tokens at the
  proxy at once (G-0012 §8).

### 9. Events of these state changes

Each write above is a state change with a `FundusEvent`
(`source: "fundus-mcp-gateway"`, `tenantId`): `server_registered`,
`server_approved`, `server_blocked`, `server_observe_mode_changed`,
`tool_approved`, `prompt_approved`, `permission_granted`,
`permission_revoked`, `kill_switch_triggered`, `kill_switch_released`, all
with the prefix `mcp_gateway.`. FUN-105 fixes the catalogue and the payloads.

## Consequences

- One `POST /authz/evaluations` answers a `tools/call` completely: grant,
  approval, observe mode and all kill switches.
- Approval state lives in SpiceDB as well as in PostgreSQL. The approval
  workflow writes both through the outbox; the relationship is what the call
  path trusts.
- Every server, tool and prompt writes three to four relationships when it is
  created and approved (`tenant`, `server` or `gateway`, `approved` for users
  and service accounts).
- `mcp_gateway.manage_servers` includes granting access, so its holders can
  give themselves tools. Tenants give it to the platform team only; a
  separate permission can be split off later.
- The fragment is validated with `zed validate` against the platform's
  composed schema; `@fundusstack/mcp-gateway-contracts` keeps that as a
  test (FUN-105).
- This repository's `AGENTS.md` and `README.md` use the names above.

## Alternatives considered

- **`call_planned` as a second permission set for observe mode:** would let a
  tenant compare a planned set with the enforced one, but doubles every grant
  and leaves open what is enforced. Observe mode per server is simpler and
  covers the rollout case.
- **Observe mode as a column in PostgreSQL only:** the call path would need
  the server record and two lookups to build `tools/list` across servers in
  different modes. In SpiceDB it is one permission (`admit`).
- **Approval only in PostgreSQL:** the gateway would intersect a SpiceDB
  lookup with a SQL filter for every list and check, and a missed filter
  would expose an unapproved tool. In SpiceDB, default-deny holds by
  construction.
- **Virtual servers as an access boundary:** a second place to grant access
  that has to agree with the tool grants. Tools are what touch systems; the
  virtual server only bundles them.
- **Person kill switch per server or per tool:** more relationships to find
  and release in an incident. Narrower restrictions are a revoked grant.
- **Wildcard grants (`user:*`) for everyone in a tenant:** convenient, but
  silently includes every future user and service account. A team makes the
  audience explicit.
