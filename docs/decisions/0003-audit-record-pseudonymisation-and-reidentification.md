# 0003: Audit record, pseudonymisation and re-identification

- Status: accepted
- Date: 2026-12-02
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §8,
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §8, §9.1, §12.6,
  [G-0014](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0014-event-type-names.md),
  [fundusstack 0013](https://github.com/funduslabs/fundusstack/blob/main/docs/decisions/0013-pseudonymization-and-the-pseudonymous-actor.md) (pseudonymisation and the pseudonymous actor),
  [ADR 0001](./0001-access-model-and-spicedb-schema.md) (permissions, observe mode, kill switch),
  [ADR 0002](./0002-mcp-proxy-design.md) §5.5, §8, §9 (audit rows, states, refusals)

## Context

The gateway's local audit log is what a works council and a data protection
officer review before they agree to the gateway. Before the audit record
(FUN-78), the audit API (FUN-83), re-identification (FUN-84), the handling of
platform lifecycle events (FUN-89) and the documentation (FUN-98) are built,
this ADR fixes what a record holds, how pseudonymisation applies to it and to
the call events, how re-identification works, and when records are deleted.

Fixed inputs:

- The log holds every call: person, MCP client, server, tool, decision. It is
  pseudonymised by default, re-identification needs four eyes, and it is
  exported as JSON and OCSF.
- Every call writes its record and one `FundusEvent` in one transaction; SIEM
  forwarding uses the platform's tenant webhooks (G-0011 §8.6, G-0012 §9.4).
- The tamper-evident trail with retention across products is a Fundus Cloud
  feature, not part of this repository (G-0004).
- fundusstack ADR 0013 fixes the scheme: a random pseudonym `psn_…` per user,
  tenant and product, an encrypted mapping in the product's database, the
  pseudonym in `actor.id` with `pseudonymous: true` and no `act`, a `data`
  allowlist per pseudonymised event type, re-identification as a lookup
  `pseudonym → user` after a four-eyes approval through
  `@funduslabs/approvals`, and erasure by deleting the mapping row. The
  shared module `@funduslabs/pseudonymization` implements it.
- ADR 0002 §8 fixes the unit (one row per logical call, across its rounds),
  its states and outcomes, and that arguments, results and answers to input
  requests are not stored.

## Decision

### 1. The audit record

One row per audited call (ADR 0002 §8.1, §8.2), in the table
`audit_records`, tenant-scoped with row-level security like every tenant
table. The operational columns of ADR 0002 (state, round, one-time id,
expiry, sealed-state bookkeeping) are not repeated here.

| Field                | Content                                                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                 | `createId` with the prefix of `mcp-gateway-contracts` (FUN-57)                                                                                     |
| `tenantId`           | from the verified product JWT                                                                                                                      |
| `startedAt`          | when the gateway accepted the request (millisecond precision)                                                                                      |
| `finishedAt`         | when the row reached its final state                                                                                                               |
| `principalType`      | `user` or `service_account` (the JWT's `principalType`)                                                                                            |
| `principal`          | for `user`: the pseudonym `psn_…`, never the user id; for `service_account`: its `sac_…` id                                                        |
| `clientId`           | the OAuth application from `act.sub`, or empty when the request has no `act`                                                                       |
| `virtualServerId`    | the virtual server of the route                                                                                                                    |
| `serverId`           | the upstream server of the item                                                                                                                    |
| `method`             | `tools/call`, `prompts/get`, `resources/read` or `completion/complete`                                                                             |
| `itemType`           | `tool`, `prompt` or `resource`; for completion the type of the referenced item                                                                     |
| `itemId`             | the tool or prompt id; empty for resources                                                                                                         |
| `exposedName`        | the exposed name (`jira__create_issue`); empty for resources                                                                                       |
| `upstreamName`       | the upstream name of the tool or prompt; empty for resources                                                                                       |
| `definitionHash`     | the pinned definition hash the call was served under (ADR 0002 §4.2); empty for resources                                                          |
| `decision`           | `allowed`, `denied`, or `observed` (allowed in observe mode although `tool#call` did not hold; ADR 0001 §7)                                        |
| `reason`             | why: `granted`, `permission_missing`, `awaiting_approval`, `stopped`, `server_unchecked`, `connection_missing`, `invalid_request`, `input_refused` |
| `permission`         | the per-object permission evaluated, for example `mcp_gateway/tool#call`                                                                           |
| `credentialKind`     | how the target system was reached: `personal`, `shared` or `none`; never the id of a personal connection                                           |
| `outcome`            | `succeeded`, `failed`, `denied`, `timed_out`, `cancelled`, `abandoned` or `unknown` (ADR 0002 §8.4)                                                |
| `errorCode`          | the JSON-RPC code returned to the client (ADR 0002 §9), or empty                                                                                   |
| `upstreamError`      | `true` when the upstream server answered with an error or a tool result with `isError: true`                                                       |
| `rounds`             | number of rounds (ADR 0002 §5)                                                                                                                     |
| `inputRequests`      | per input request: type, elicitation mode, field names (form) or URL host (url), accepted, declined, cancelled or refused (ADR 0002 §5.5)          |
| `durationMs`         | wall time from `startedAt` to `finishedAt`                                                                                                         |
| `upstreamDurationMs` | time spent waiting for the upstream server, summed over rounds; the gateway's own latency is the difference                                        |
| `requestBytes`       | size of the client's request body(s)                                                                                                               |
| `responseBytes`      | size of the upstream response(s)                                                                                                                   |
| `traceId`            | the W3C trace id of the request                                                                                                                    |

**Not stored**, in the record or anywhere else in the gateway's database:

- tool arguments, tool results, prompt arguments and contents, resource
  contents, completion values and answers to input requests (ADR 0002 §8.4);
- **resource URIs.** A URI is chosen by the caller, often names the person's
  own objects or carries content (`…/users/jdoe/notes`), so it is treated as
  an argument. A resource read is recorded per server. This is the
  restrictive choice and can be revisited, for example by recording the
  matched resource template;
- the user id, name or email address of a user, their personal connection's
  id, their IP address and their user agent;
- the reason text of a kill switch.

`reason` maps to the refusals of ADR 0002 §9 (`-32001` → `permission_missing`,
`-32002` → `awaiting_approval`, `-32003` → `stopped`, `-32005` for an
unchecked server → `server_unchecked`, `-32004` → `connection_missing`,
`-32602` → `invalid_request`, `-32007` → `input_refused`). It is `granted`
for allowed calls and `permission_missing` for observed ones (the reason
they would have been denied); a failure of the upstream call shows in
`outcome` and `errorCode`, not in `reason`. A `stopped` row does not say
which kill switch applied (server, tool, prompt or person); the audit API's
explanation (FUN-83) says "stopped by an administrator", as the client's
error does. The kill-switch history names the stopped person, because it is
an administrative record (section 2.3), so comparing its times with
`stopped` rows can link a pseudonym; that history is readable only with
`mcp_gateway.use_kill_switch`, and tenants that want the two duties apart
give it and `mcp_gateway.read_audit` to different people.

### 2. Pseudonymisation in the record and in the call events

1. **Assignment.** The pseudonym is assigned with
   `@funduslabs/pseudonymization` (`assign`) in the transaction that writes
   the call's first audit row: the `in_flight` row of ADR 0002 step 9, or
   the final row of a refusal before any upstream request. There is no
   cache of user id to pseudonym in the first release; any cache needs an
   amendment of this ADR, because it must respect the erasure fence. When
   `assign` refuses because the user was erased (fundusstack 0013 §5.2), the
   call ends with `-32603` before any upstream request and without a record;
   the access log notes it without the principal.
2. **Service accounts** are not pseudonymised (0013 §3): the record and the
   event carry the `sac_…` id. Their owner is not recorded.
3. **Administrative actions keep the real actor** (0013 §3): server
   registration and approval, grants, kill switches (including the stopped
   person), observe mode, re-identification, exports and retention runs.
4. **Call events.** The eight call events of ADR 0002 §8.3 are the
   gateway's pseudonymised event types. For a user they carry
   `actor: { type: "user", id: "psn_…", pseudonymous: true }`, no
   `displayName` and no `act`. For a service account the actor is
   `{ type: "service_account", id: "sac_…" }` with `act` when the JWT has
   one. `audience` is
   `[{ kind: "permission", resource: "tenant:<tenantId>", permission: "mcp_gateway_read_audit" }]`,
   never a `user` entry. The `data` allowlist, the same for all eight types:

   | Field                 | Content                                               |
   | --------------------- | ----------------------------------------------------- |
   | `auditRecordId`       | the record                                            |
   | `virtualServerId`     | as in the record                                      |
   | `serverId`            | as in the record                                      |
   | `method`              | as in the record                                      |
   | `itemType`            | as in the record                                      |
   | `itemId`              | as in the record; absent for resources                |
   | `exposedName`         | as in the record; absent for resources                |
   | `decision`            | as in the record                                      |
   | `reason`              | as in the record                                      |
   | `permission`          | as in the record                                      |
   | `wouldHaveBeenDenied` | `true` on `tool_called` when `decision` is `observed` |
   | `outcome`             | as in the record                                      |
   | `errorCode`           | as in the record, when set                            |
   | `durationMs`          | as in the record                                      |

   Not in the event: `clientId` (0013 §4: an application one person
   registered identifies that person), `traceId` and request ids (0013 §3),
   `credentialKind`, sizes, input requests and anything in "Not stored"
   above. FUN-105 writes these schemas into `mcp-gateway-contracts` and
   marks the eight types as pseudonymised in the event catalogue.

5. **Logs.** While a call is handled, the request logger names the
   pseudonym, never the user id; before assignment it names no principal
   (0013 §3). Logs are kept no longer than the operator's log retention.
   The platform proxy logs the principal of every request it forwards with
   the same trace id; reading those logs is an operator's access outside
   the gateway, and the documentation (FUN-98) says so.
6. **The client in the record.** `clientId` stays in the record, because
   blocking a misbehaving client in the platform needs it. A dynamically
   registered application may have a single user, and the platform may show
   who authorised it to tenant admins. So `clientId` is
   shown only to holders of `mcp_gateway.read_audit`, is in exports but in
   no event, and the documentation tells tenants that a person who is
   both a tenant admin and an audit reader can link some pseudonyms
   through it.

### 3. Re-identification

1. **What a request covers.** A request names one to 100 audit record ids,
   all with the same pseudonym, and a reason (required, 20 to 2,000
   characters). It asks who is behind that pseudonym. Because the pseudonym
   is stable (0013 §2), the answer identifies the person in all records
   with it; the records are the occasion that the approver judges, not a
   limit of what is revealed. A request naming a bare pseudonym, records of
   different pseudonyms or records of service accounts is refused (`400`).
   A request for a pseudonym whose mapping no longer exists (erased) is
   refused with `409` `subject_erased`.
2. **Who.** Requester and approver are different human users of the tenant
   who hold `mcp_gateway.reidentify_audit`, compared by user id; service
   accounts can do neither ([api.md](../api.md) rule 8). The approver
   approves or rejects with a comment. Approval runs through
   `@funduslabs/approvals`.
3. **Who sees the identity.** Only the requester, through
   `POST /v1/reidentifications/{id}/reveal`. The response holds the user id
   and the display name, read from the platform with the requester's
   session (FUN-84). The approver never sees it, and it is written into no
   event, log, audit record or approval record (0013 §1.3).
4. **For how long.** An approval can be revealed once, within 24 hours of
   being approved (operator setting `audit.reidentification.revealWindowHours`,
   1 to 168). The response is sent with `Cache-Control: no-store`. A
   second call answers `409` `already_revealed`; an unused approval is
   closed when the window ends. A request that is neither approved nor
   rejected is closed after 7 days.
5. **Each view is recorded.** The reveal sets `revealedAt` on the
   re-identification and emits `mcp_gateway.pseudonym_reidentified`. Since a
   reveal happens at most once, every view is an event.
6. **Events.** `mcp_gateway.reidentification_requested`, `…_approved`,
   `…_rejected`, `…_closed` (`data.reason`: `expired`, `not_revealed` or
   `subject_erased`) and `mcp_gateway.pseudonym_reidentified`. Their actor is
   the real requester or approver (`system` for closing); `data` carries
   only the re-identification id, the approval id and, for `closed`, the
   reason. No pseudonym, no record ids, no reason text (0013 §1.3).
   `audience`: `permission` `mcp_gateway_reidentify_audit` on the tenant.
7. **Who reads requests.** The re-identification resources (reason,
   pseudonym, record ids, decision) are readable only with
   `mcp_gateway.reidentify_audit`. Holders of `mcp_gateway.read_audit` see
   neither the requests nor whether a pseudonym was re-identified.

### 4. Self-view: not in the first release

A person cannot read their own audit records without
`mcp_gateway.read_audit`. "Why was my call blocked?" is answered at call
time: every refusal names what happened and the next step (ADR 0002 §9). A
self-view would be a new way to reach the mapping in the direction
`user → pseudonym`, which 0013 does not offer, and a new audit read path
with its own disclosure rules (records of a service account the person
owns, linking through `clientId`). Leaving it out is the restrictive choice
and can be revisited: a later self-view would show only the caller's own
records, found through `lookup` inside the service, and would not return
the pseudonym.

Requests of a person under GDPR Art. 15 for their audit data go to the
tenant's data protection officer; the procedure (FUN-98) and any tooling
for it come with that revision.

### 5. Deletion of a user and of a tenant's data

Both signals arrive as platform events, verified as 0013 §5.1 describes
(FUN-89). Handling is idempotent.

1. **`user.deleted`.** The gateway calls `forget` of
   `@funduslabs/pseudonymization`: under the subject lock it deletes the
   user's mapping row and adds the erasure-journal entry (0013 §5.2). The
   audit records and past events keep the pseudonym and are not rewritten;
   without the mapping row it no longer leads to a person. Every open
   re-identification of that pseudonym (requested, or approved and not
   revealed) is closed with `subject_erased`. The user's grants, kill
   switch relationships and personal connections are removed as FUN-89
   decides; nothing in the audit names them.
2. **`license.expired`** deletes nothing (G-0012 §12.6). Records stay
   readable and retention keeps running.
3. **`license.data_purge_due`** with `data.productId` of the gateway: the
   gateway deletes all audit records and re-identifications of the tenant,
   the mapping and the erasure journal, and destroys the tenant key
   (0013 §5.5). It emits one event for the tenant's purge, defined with
   FUN-89, and none per record.
4. **Backups** keep deleted rows until they expire; the operator's backup
   retention bounds this and the documentation (FUN-98) states it, as 0013
   §5.4 requires. After a restore, the journal is replayed before the
   gateway serves requests (0013 §5.4).

### 6. Retention

The open-source edition deletes audit records after a configurable period:

- `audit.retentionDays` in `fundus.config.yaml`, default **180**, minimum 1.
  Six months is the minimum the EU AI Act asks of deployers for logs of
  high-risk systems (Art. 26(6)); operators with a longer duty raise it,
  operators with a works-council agreement for less lower it. The service
  logs a warning at start when it is below 180.
- A daily job deletes final records whose `finishedAt` is older than the
  period, per tenant in batches, and emits one
  `mcp_gateway.audit_records_expired` per tenant and run (`actor: system`,
  `data`: cutoff and count). Rows that are not final are left to the
  sweeper of ADR 0002 §8.5 first.
- Closed re-identifications are deleted after the same period, counted
  from closing or revealing.
- A mapping row whose pseudonym appears in no audit record and no open
  re-identification is deleted after the run, without an erasure-journal
  entry, so the person gets a new pseudonym on their next call. This needs
  a `prune` operation in `@funduslabs/pseudonymization` that takes the
  subject lock; until it exists, mapping rows stay.
- Delivered outbox rows follow the dispatcher's retention
  (`@funduslabs/events-server`). Copies at tenant webhooks, SIEMs and Fundus
  Cloud follow their own retention, outside the gateway.
- A per-tenant setting is not offered in the first release.

### 7. Reading and exporting

- The audit API (FUN-83) needs `mcp_gateway.read_audit` and returns the
  fields of section 1 (with `clientId`, section 2.6). It never resolves a
  pseudonym.
- Exports (JSON lines, OCSF) contain the same fields; the OCSF mapping and
  version are FUN-83's, with the pseudonym as the actor's user id and the
  `principalType` kept. Each export emits
  `mcp_gateway.audit_records_exported` with the real actor, the filter and
  the number of records, because an export takes the log out of the
  gateway's access control.
- Reads through the API are not events.

## Consequences

- The record can answer who (as a pseudonym), with which client, on which
  virtual server, server and item, with which decision and why, how long it
  took and how it ended, without any content of the call.
- Webhooks and SIEMs receive pseudonyms, no client id and no trace id for
  usage; correlating a call with a person needs a re-identification with its
  approval trail.
- New event types, added to the README and to `mcp-gateway-contracts`
  (FUN-105): `reidentification_rejected`, `reidentification_closed`,
  `pseudonym_reidentified`, `audit_records_expired`,
  `audit_records_exported`, and the purge event of FUN-89. The planned
  `reidentification_requested` and `reidentification_approved` keep their
  names.
- `api.md` rule 9 is settled: `read_audit` is required for every audit
  read.
- Dependencies in `fundusstack`: `@funduslabs/pseudonymization` (including
  `prune`), `@funduslabs/approvals`, and the platform's delivery of its own
  events to products (0013 §5.1). Until that delivery exists, `user.deleted`
  cannot be honoured automatically.
- Assigning a pseudonym adds one indexed lookup (and, on a person's first
  call, an insert) to the transaction of the first audit write. The
  benchmark of FUN-78 measures it; a cache needs an amendment.
- Decisions taken as the more restrictive option and open to revision:
  - no self-view of one's own records (section 4);
  - resource URIs not recorded (section 1);
  - the kill-switch scope not recorded on `stopped` rows (section 1);
  - re-identification needs record ids and reveals once, within 24 hours;
  - exports are events;
  - a default retention of 180 days instead of none.

## Alternatives considered

- **Keep records until the operator deletes them:** the simplest, but a
  works council and GDPR Art. 5(1)(e) expect a deletion period; operators
  who need longer set it.
- **Re-identification of single records only:** sounds narrower, but the
  stable pseudonym makes the person known in every record anyway. Being
  honest about the scope lets the approver judge it.
- **Request by bare pseudonym:** gives the approver no occasion to judge
  and invites fishing; records as the occasion do not.
- **Showing the identity for a period, or to the approver as well:** more
  people and more time with the identity, and repeated views that would each
  need recording. One reveal to the requester is enough to act on.
- **Self-view for every user:** answers "why was my call blocked?" in the
  console, but the call already answers it, and it opens a reverse lookup
  of the mapping.
- **Client id in the call events:** useful for SIEM rules per client, but
  0013 §4 forbids `act` on a pseudonymous actor for the reason above.
- **Recording resource URIs or tool arguments:** better forensics, but the
  log would hold content and personal data of the call, which the works
  council and the decided scope exclude.
- **Recording which kill switch stopped a call:** more precise, but a
  person stop would mark that person's pseudonym directly.
