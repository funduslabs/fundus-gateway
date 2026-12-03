# 0009: Server approval and server status

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §1, §3, §4,
  [ADR 0008](./0008-server-registration-and-tool-discovery.md),
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §1.4
- Amends: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §4 (no
  automatic block of the whole server on a changed definition)
- Amended by: [ADR 0013](./0013-tool-definition-pinning.md) (§1, §5, §8:
  tool requests, `subjectType: tools`, with the gateway as requester;
  approving a server pins its tools' definitions)

## Context

"Register a server, then review and approve it" is the second step of the
core loop (FUN-69). ADR 0008 left every discovered server
`pending_approval` without a way out. The ticket's original scope planned
four-eyes approval and an automatic block of the whole server when a tool
definition changes. The product owner decided on 2026-12-01:

1. no four-eyes requirement: `manage_servers` and `approve_servers` stay
   separate permissions, one person may hold both and approve their own
   registration, and a registering principal who holds `approve_servers`
   gets the server approved on registration, recorded as such;
2. one approver is enough, and `@funduslabs/approvals` must allow more
   later without an API change;
3. no automatic block of the whole server on a changed definition: changes
   are approved per tool and per prompt (FUN-72); manual block and unblock
   by `approve_servers` stay;
4. re-approval keeps existing permissions, and the approval view shows who
   gains access;
5. a server that uses one shared credential for every user shows a warning
   in the approval view;
6. no automatic approval of changes in the first release.

## Decision

1. **A module `approvals`** owns the table `approvals_request` and the
   operations `listApprovals`, `getApproval`, `approveApproval` and
   `rejectApproval` (tag `approvals`). A request is an `ApprovalRequest` of
   `@funduslabs/approvals` (subject, requester, reason, policy, status,
   decisions, closing) plus what the gateway adds: a `snapshot` of what is
   approved (the server's URL and credential mode and the id, name and
   exposed name of every tool its discovery listed) and `warnings`
   (`shared_credential` for `secret_reference` and `dynamic_secret`). Its
   id has the prefix `apv`. A request stays after its server is removed, as
   the record of who decided what. At most one request per subject is
   `pending` (a partial unique index).
2. **Policy.** Server requests follow `requiredApprovals: 1`,
   `separation: none`, `decisionReason: rejection`. The policy is stored
   with each request, so raising `requiredApprovals` is a change of one
   constant, and the server's status follows the request's outcome (an
   approval recorded short of the count leaves it `pending_approval`, also
   on registration); the API already shows the policy and every decision. A
   decision by the requester is recorded with `byRequester: true`, and
   `mcp_gateway.server_approved` carries `selfApproved`.
3. **Status machine of a server.**

   | From               | To                  | How                                                  | Permission       | Event                                  |
   | ------------------ | ------------------- | ---------------------------------------------------- | ---------------- | -------------------------------------- |
   | (registration)     | `pending_approval`  | tools discovered; a request is opened                | `manage_servers` | `server_registered`                    |
   | (registration)     | `approved`          | as above, and the registrant holds `approve_servers` | both             | `server_registered`, `server_approved` |
   | `pending_approval` | `approved`          | `POST /v1/approvals/{id}/approve`                    | `server#approve` | `server_approved`                      |
   | `pending_approval` | `rejected`          | `POST /v1/approvals/{id}/reject` with a reason       | `server#approve` | `server_rejected`                      |
   | `approved`         | `blocked`           | `PATCH /v1/servers/{id}` `status: blocked`           | `server#approve` | `server_blocked`                       |
   | `blocked`          | `approved`          | `PATCH /v1/servers/{id}` `status: approved`          | `server#approve` | `server_unblocked`                     |
   | any                | `pending_approval`  | a new URL whose tools are discovered; a new request  | `server#manage`  | `server_updated`                       |
   | any                | `discovery_pending` | a new URL that wants a credential                    | `server#manage`  | `server_updated`                       |

   Any other status change through `PATCH` is `409`
   `server_status_transition_forbidden`; setting the current status
   changes nothing. `status` is changed on its own, since it needs another
   permission and has its own event (`400` otherwise), with an optional
   `reason` (1 to 500 characters) that the server keeps as `statusReason`
   until its status changes otherwise (FUN-93). The reason stays out of
   `server_blocked` and `server_unblocked`, which carry no free text, like
   the kill switch's events. It is optional in the API, so existing
   clients keep working; the console always asks for one. Only `approved` is
   available: the proxy reads the PostgreSQL status first (ADR 0001 §3).

4. **A new URL is a new request.** It withdraws the open request (reason
   "The server's URL changed.") and opens a new one for the new snapshot,
   whatever the status was, so a rejected or blocked server gets back to
   approval only through an approver. A changed URL is never approved
   automatically, even for a principal who holds `approve_servers`
   (decision 6). Removing a server withdraws its open request.
5. **SpiceDB.** Approving `touch`es `approved@mcp_gateway/gateway:<tenant id>`
   (ADR 0001 §2 as amended on 2026-12-03; first `approved@user:*` and
   `approved@service_account:*`, which the platform refuses) on the server and on each tool of the
   request's snapshot that still exists; a tool added since stays
   unapproved until it is approved on its own (FUN-72). Blocking deletes
   the server's `approved`; unblocking writes it again, and the tools keep
   theirs, so an unblocked server offers what it offered before. A new URL
   deletes `approved` of the server and of every tool listed again, the
   tools' as known relationships in batches. The
   writes go through the outbox with the server, in the transaction of the
   state change, and are applied right after the commit (ADR 0001 §8).
   Blocking is not the kill switch: `server#blocked` belongs to
   `use_kill_switch` (FUN-80) and both stop the server independently.
6. **Locks.** Every change locks the server row before its request, so a
   decision and a URL change never deadlock, and a decision on a request
   withdrawn meanwhile is `409` `approval_closed`.
7. **Access.** Reads need `manage_servers` or `approve_servers`
   (docs/api.md rule 4). Decisions and block/unblock check
   `mcp_gateway/server#approve` on the server; an approval that is
   missing, of another tenant or whose server the caller may not approve
   is `404`, like a server the caller may not change.
8. **Module boundary.** `servers` depends on `approvals`, never the
   reverse: `approvals` stores, reads and decides requests; the decision
   operations live in `servers` (`decideServerApproval`), which locks the
   server, decides through `approvals` and changes the server. Tool and
   prompt subjects (FUN-72) add their own decision service and dispatch by
   `subjectType`.

## Consequences

- FUN-72 approves changed tools and prompts per item with the same table
  and policy; ADR 0001 §4 now says so, and a changed definition no longer
  sets the whole server back to `pending_approval`.
- Who gains access with an approval (decision 4) needs the grants of
  FUN-71; the approval view adds it once grants exist. Re-approval does
  not touch grants.
- More than one required approval needs an event for a recorded but not
  yet sufficient approval (`approval_recorded`), which the contracts do
  not define yet; with one approver it cannot happen.
- Withdrawing a request is part of the server's state change and has no
  event of its own.
- A blocked server refusing calls is proven once the proxy exists (FUN-73).
- Decisions taken as the more restrictive option and open to revision: a
  new URL withdraws an approval even for a principal who may approve; a
  rejected server returns to approval only with a new URL; a server's
  status is changed on its own.

## Alternatives considered

- **Four-eyes by default:** safer, but the product owner decided against
  it for the first release; the policy is stored per request, so a stricter
  one needs no migration.
- **Approval records inside the `servers` module:** fewer modules, but tool
  and prompt approvals (FUN-72) and other subjects would share a table
  owned by servers.
- **`approvals` calling into `servers` for decisions:** the route would sit
  in its own module, but `servers` also opens and withdraws requests, so the
  modules would import each other.
- **Blocking through the kill switch relation `server#blocked`:** one
  mechanism fewer, but the kill switch belongs to another permission and its
  own resource (FUN-80); an approver's block is a status of the catalog.
- **Approving on registration without a request:** one row fewer, but the
  record of who approved what and when would be missing.
