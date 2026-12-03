# 0003: Audit record, pseudonymisation and re-identification

- Status: accepted
- Date: 2026-12-02
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §8,
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §3, §4, §8, §9, §12,
  [G-0014](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0014-event-type-names.md),
  [fundusstack 0013](https://github.com/funduslabs/fundusstack/blob/main/docs/decisions/0013-pseudonymization-and-the-pseudonymous-actor.md) (pseudonymisation and the pseudonymous actor),
  [ADR 0001](./0001-access-model-and-spicedb-schema.md) (permissions, observe mode, kill switch),
  [ADR 0002](./0002-mcp-proxy-design.md) §5, §8, §9 (audit rows, states, refusals)
- Amended by: [ADR 0015](./0015-mcp-endpoint.md) (the refusal codes are `-31001`…`-31007`),
  [ADR 0032](./0032-platform-lifecycle-events.md) (the order of the erasure steps of §5.1)
- Amends: [ADR 0002](./0002-mcp-proxy-design.md) §5.5 (the record keeps the type, mode and disposition of an input request, not its field names or URL host; section 1)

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
- Every call's final state and its one `FundusEvent` are committed in one
  transaction; SIEM forwarding uses the platform's tenant webhooks
  (G-0011 §8.6, G-0012 §9.4), which filter by tenant and event type only.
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
expiry) are not repeated here. A field that is not known yet when a call is
refused (for example the item of a call refused before it resolved) is
empty.

| Field                | Content                                                                                                                                         | API, export |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| `id`                 | `createId` with the prefix of `mcp-gateway-contracts` (FUN-57)                                                                                  | yes         |
| `tenantId`           | from the verified product JWT                                                                                                                   | yes         |
| `startedAt`          | when the gateway accepted the request (millisecond precision)                                                                                   | yes         |
| `finishedAt`         | when the row reached its final state                                                                                                            | yes         |
| `principalType`      | `user` or `service_account` (the JWT's `principalType`)                                                                                         | yes         |
| `principal`          | for `user`: the pseudonym `psn_…`, never the user id; for `service_account`: its `sac_…` id                                                     | yes         |
| `clientId`           | the OAuth application from `act.sub`, or empty when the request has no `act`                                                                    | no (2.7)    |
| `clientName`         | the application's registered name, as the platform reports it when the record is written                                                        | no (2.7)    |
| `virtualServerId`    | the virtual server of the route                                                                                                                 | yes         |
| `serverId`           | the upstream server of the item                                                                                                                 | yes         |
| `method`             | `tools/call`, `prompts/get`, `resources/read` or `completion/complete`                                                                          | yes         |
| `itemType`           | `tool`, `prompt` or `resource`; for completion the type of the referenced item                                                                  | yes         |
| `itemId`             | the tool or prompt id; empty for resources                                                                                                      | yes         |
| `exposedName`        | the exposed name (`jira__create_issue`); empty for resources                                                                                    | yes         |
| `upstreamName`       | the upstream name of the tool or prompt; empty for resources                                                                                    | yes         |
| `definitionHash`     | the pinned definition hash the call was served under (ADR 0002 §4.2); empty for resources                                                       | yes         |
| `decision`           | `allowed`, `denied` or `observed` (see below)                                                                                                   | yes         |
| `reason`             | `granted`, `permission_missing`, `awaiting_approval`, `stopped`, `server_unchecked`, `connection_missing`, `invalid_request` or `input_refused` | yes         |
| `permission`         | the per-object permission evaluated, for example `mcp_gateway/tool#call`                                                                        | yes         |
| `credentialKind`     | how the target system was reached: `personal`, `shared` or `none`; never the id of a personal connection                                        | yes         |
| `outcome`            | `succeeded`, `failed`, `denied`, `timed_out`, `cancelled`, `abandoned` or `unknown` (ADR 0002 §8.4)                                             | yes         |
| `errorCode`          | the JSON-RPC code returned to the client: the gateway's (ADR 0002 §9) or the upstream server's, passed through                                  | yes         |
| `upstreamError`      | `true` when the error or a tool result with `isError: true` came from the upstream server                                                       | yes         |
| `rounds`             | number of rounds (ADR 0002 §5)                                                                                                                  | yes         |
| `inputRequests`      | per input request: its type (`elicitation`, `sampling`, other), the elicitation mode, and `accepted`, `declined`, `cancelled` or `refused`      | yes         |
| `durationMs`         | wall time from `startedAt` to `finishedAt`                                                                                                      | yes         |
| `upstreamDurationMs` | time spent waiting for the upstream server, summed over rounds; the gateway's own latency is the difference                                     | yes         |
| `requestBytes`       | size of the client's request bodies                                                                                                             | yes         |
| `responseBytes`      | size of the upstream responses                                                                                                                  | yes         |
| `traceId`            | the W3C trace id of the request, for operators correlating with the gateway's own logs                                                          | no (2.6)    |

**Decision, reason and outcome** describe the call's final state:

- `decision` is `denied` when the call was refused at any point, also in a
  later round (a refused input request, a failed check on a retry,
  ADR 0002 §5.3). Then `reason` names the refusal and `outcome` is
  `denied`.
- Otherwise `decision` is `observed` when the call was admitted only because
  its server is in observe mode (`tool#admit` held, `tool#call` did not;
  ADR 0001 §7), with `reason` `permission_missing`; and `allowed` with
  `reason` `granted` in every other case.
- An allowed or observed call that failed upstream keeps its decision; the
  failure is in `outcome`, `errorCode` and `upstreamError`. `-31005` is a
  refusal with `server_unchecked` only when the server's last successful
  check was too old before forwarding (ADR 0002 §4.4); an unreachable or
  timed-out upstream is `outcome` `failed` or `timed_out` with `errorCode`
  `-31005`.
- `reason` maps to the codes of ADR 0002 §9: `-31001` → `permission_missing`,
  `-31002` → `awaiting_approval`, `-31003` → `stopped`, `-31004` →
  `connection_missing`, `-32602` → `invalid_request`, `-31007` →
  `input_refused`.
- A `stopped` row does not say which kill switch applied (server, tool,
  prompt or person); the audit API's explanation (FUN-83) says "stopped by
  an administrator", as the client's error does.

**Not stored** in the record, in events or in logs:

- tool arguments, tool results, prompt arguments and contents, resource
  contents, completion values and answers to input requests (ADR 0002 §8.4);
- **resource URIs.** A URI is chosen by the caller, often names the person's
  own objects or carries content (`…/users/jdoe/notes`), so it is treated as
  an argument. A resource read is recorded per server. This is the
  restrictive choice and can be revisited, for example by recording the
  matched resource template;
- **field names and URL hosts of input requests.** An upstream server
  chooses them and can put personal data in them. This amends ADR 0002 §5.5,
  which recorded them;
- the user id, name or email address of a user, their personal connection's
  id, their IP address and their user agent;
- the reason text of a kill switch.

The only other place where call data lives is the waiting call of a
multi-round-trip request (ADR 0002 §5.3: the requested schema of the round,
for validating the answer). It is deleted when the call reaches its final
state and is never exported.

### 2. Pseudonymisation in the record and in the call events

1. **Assignment.** The pseudonym is assigned with
   `@funduslabs/pseudonymization` (`assign`) in the transaction that writes
   the call's first audit row: the `in_flight` row of ADR 0002 step 9, the
   `awaiting_input` row written before the gateway's own "Connect your
   account" elicitation is returned (ADR 0002 §6.5, before any upstream
   request), or the final row of a refusal before any upstream request. There is no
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
   Where such an event targets a person (a person kill switch and its
   release), the actor is named and the target is not in `data`: the event
   carries the kill switch's id and scope `person`, and the person is read
   through the kill-switch API with `mcp_gateway.use_kill_switch`. Tenant
   webhooks forward every event type to whoever subscribes (G-0012 §9.4),
   so a named target would pair with that person's `stopped` denials. This
   fixes the payload FUN-105 defines for ADR 0001 §6.
4. **Connection events.** `mcp_gateway.connection_created` and
   `mcp_gateway.connection_revoked` are usage: a person connects or
   disconnects their own account (api.md: own connections only). They are
   pseudonymised like the call events, and `data` carries the server id
   only, never the connection's id (0013 §3).
5. **Call events.** The eight call events of ADR 0002 §8.3 are the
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

   Every id in it names a shared, tenant-wide object (virtual server,
   server, tool, prompt), never an object of the person (0013 §3). A
   refused call is a `…_denied` event, also when it was admitted in observe
   mode first. Not in the event: `clientId` and `clientName` (0013 §4),
   `traceId` and request ids (0013 §3), `credentialKind`, sizes, input
   requests and anything in "Not stored" above. FUN-105 writes these
   schemas into `mcp-gateway-contracts` and marks these eight types and the
   two connection events as pseudonymised in the event catalogue.

6. **Logs and traces.** While a call is handled, the request logger names
   the pseudonym, never the user id; before assignment it names no
   principal (0013 §3). `traceId` stays in the record so that operators can
   find the gateway's own logs of a call; it is not returned by the audit
   API or in exports, because the platform proxy logs the principal of
   every request with the same trace id. Reading those logs is operator
   access outside the gateway; the documentation (FUN-98) says so.
7. **The client.** `clientId` and `clientName` stay in the record, because
   the log must name the client and blocking a misbehaving client in the
   platform needs it. Both can identify a person: a dynamically registered
   application may have a single user, whom the platform's consent data
   names, and its name is chosen by whoever registers it ("Jane's agent").
   So, like the person, the client is not shown by the audit API or in
   exports, and the API offers no filter by client. It is disclosed only to
   the requester of an approved re-identification, for the records it cites
   (section 3.3). Showing a client category the platform controls (a
   verified, widely used client) is a revision once the platform offers
   one.
8. **Linkability that remains.** Some links between a pseudonym and a
   person are possible without a re-identification. They are accepted and
   documented for works councils and data protection officers (FUN-98):
   - **Timing with administrative records.** Whoever reads the kill-switch
     list (`mcp_gateway.use_kill_switch`) knows whom they stopped, and
     `stopped` denials of one pseudonym from then on point to that person.
     A grant event names its grantee (an administrative action), so a grant
     to a single user followed by the first calls of one pseudonym does the
     same. Hiding grantees would remove the accountability 0013 requires.
   - **Timing with platform logs and events** (sign-ins, the proxy's access
     log), for whoever can read them.
   - **Context the reader already knows** (the only user of a tool).

   Tenants that want these duties apart give `mcp_gateway.read_audit`,
   `mcp_gateway.use_kill_switch`, tenant administration and webhook
   administration to different people.

### 3. Re-identification

1. **What a request covers.** A request cites one to 100 audit records, all
   with the same pseudonym, and states a reason (required, 20 to 2,000
   characters). It asks who is behind that pseudonym. Because the pseudonym
   is stable (0013 §2), the answer identifies the person in all records
   with it; the cited records are the occasion that the approver judges,
   not a limit of what is revealed. Record ids are looked up in the
   caller's tenant; an id that does not resolve there is a `404`, so a
   request reveals nothing about other tenants. A request naming a bare
   pseudonym, records of different pseudonyms or records of service
   accounts is refused (`400`); a request for a pseudonym whose mapping no
   longer exists is refused with `409` `subject_erased`.
2. **Who.** Requesting, approving, rejecting and revealing each need
   both `mcp_gateway.reidentify_audit` and `mcp_gateway.read_audit`: the
   requester cites records, the approver judges them, and the reveal
   discloses fields of them. One re-identification permission serves both
   roles, as ADR 0001 §1 decided. Four eyes are enforced on accounts, for
   every step including the reveal:
   - requester and approver are different users of the tenant, compared by
     user id;
   - service accounts can do none of the steps, and neither can a request
     whose JWT carries `act`, so no OAuth application or agent acts for a
     person in this workflow;
   - a personal access token acts as its user. The gateway cannot tell it
     from a browser session (the product JWT carries no credential type,
     G-0012 §4), so a person could automate their own step; they remain
     accountable for it as for their session. "Four eyes" in this
     repository therefore means two accountable user accounts
     ([api.md](../api.md) rule 8 says so). Requiring an interactive session
     needs a credential claim from the platform; that is a `fundusstack`
     follow-up and would tighten, not change, this workflow.

   Approval runs through `@funduslabs/approvals`. The approver approves or
   rejects with a comment.

3. **Who sees the identity.** Only the requester, through
   `POST /v1/reidentifications/{id}/reveal`. The response holds the user
   id, the display name, and the client (`clientId`, `clientName`) of each
   cited record. The
   gateway reads the display name from the platform's directory with the
   requester's forwarded product JWT, so the platform's own `user#view`
   check applies; when it is not visible, the response holds the user id
   only. The approver never sees the identity, and it is written into no
   event, log, audit record or approval record (0013 §1.3).
4. **For how long, and once.** An approval can be revealed once, within 24
   hours of being approved (operator setting
   `audit.reidentification.revealWindowHours`, 1 to 168). The reveal runs
   in one transaction, tenant-scoped:
   1. a conditional update from `approved` to `revealed` for this requester,
      before the window ends;
   2. the requester's permissions (section 3.2) checked again, and the
      approval unchanged;
   3. `reidentify` of `@funduslabs/pseudonymization` under the subject lock
      (section 3.8), after checking the erasure journal; a missing mapping
      or a journal entry closes the request as `subject_erased` instead;
   4. the event `mcp_gateway.pseudonym_reidentified` enqueued in the outbox.

   The identity is returned only after this transaction committed, with
   `Cache-Control: no-store`. A failed response does not reopen it: the
   requester asks again. A second call answers `409` `already_revealed`.
   An approval not revealed within the window is closed; a request neither
   approved nor rejected within 7 days is closed. After a database restore,
   every open re-identification (`requested` or `approved`) and its
   approval are closed (`restored`) before the gateway serves requests, so
   a request that was approved and revealed after the backup cannot be
   approved or revealed again.

5. **Each view is recorded.** A reveal happens at most once and always
   emits `mcp_gateway.pseudonym_reidentified`.
6. **Events.** `mcp_gateway.reidentification_requested`, `…_approved`,
   `…_rejected`, `…_closed` and `mcp_gateway.pseudonym_reidentified`. Their
   actor is the real requester or approver (`system` for closing).
   `pseudonym_reidentified` carries only the approval id in `data`
   (0013 §1.3); the others carry the re-identification id and the approval
   id, and `closed` its reason (`expired`, `not_revealed`, `subject_erased`
   or `restored`). No event carries the pseudonym, record ids, the reason or
   the approver's comment, and the gateway passes neither text to the
   approval module's events or to logs. Tests assert that the serialised
   events contain no free text. `audience`: `permission`
   `mcp_gateway_reidentify_audit` on the tenant.
7. **Who reads requests.** The re-identification resources (reason,
   pseudonym, cited records, decision, comment) are readable only with
   both permissions of section 3.2. Holders of only
   `mcp_gateway.read_audit` see neither the requests nor whether a
   pseudonym was re-identified.
8. **One lock order.** Creating a request, approving it, revealing it and
   erasing the user (section 5.1) each take the subject lock of
   `@funduslabs/pseudonymization` for the pseudonym first, in their own
   transaction, and only then check eligibility (mapping present, no
   erasure-journal entry, request state). So a request created while the
   user is being erased either sees the erasure and is refused, or exists
   before it and is closed by it.

### 4. Self-view: not in the first release

A person cannot read their own audit records without
`mcp_gateway.read_audit`. "Why was my call blocked?" is answered at call
time: every refusal names what happened and the next step (ADR 0002 §9). A
self-view would be a new way to reach the mapping in the direction
`user → pseudonym`, which 0013 does not offer, and a new audit read path
with its own disclosure rules (records of a service account the person
owns, linking through the client). Leaving it out is the restrictive choice
and can be revisited: a later self-view would show only the caller's own
records, found through `lookup` inside the service, and would not return
the pseudonym.

Requests of a person under GDPR Art. 15 for their audit data go to the
tenant's data protection officer; the procedure (FUN-98) and any tooling
for it come with that revision.

### 5. Deletion of a user and of a tenant's data

Both signals arrive as platform events, verified as 0013 §5.1 describes
(FUN-89), and are handled idempotently. Automatic handling ships only once
the platform delivers its events to products (0013 §5.1); until then the
documentation (FUN-98) describes the manual procedure.

1. **`user.deleted`.** The erasure journal lives in its own store
   (0013 §5.3), so erasure runs in two idempotent steps:
   1. `forget` of `@funduslabs/pseudonymization` writes the journal entry
      first. From then on `assign`, a new request and a reveal are refused
      for that user, whatever happens next (they all check the journal,
      section 3.8).
   2. One database transaction, tenant-scoped and under the subject lock:
      find the pseudonym through `lookup`, close every open
      re-identification of it (requested, or approved and not revealed)
      with `subject_erased` and their events, and delete the mapping row.

   If the second step fails, the platform's redelivery runs both steps
   again: the journal entry exists already, and the mapping row is still
   there to find the pseudonym. A redelivery after both steps finds no
   mapping row and has nothing left to do.
   The audit records and past events keep the pseudonym and are not
   rewritten; without the mapping row it no longer leads to a person.
   The user's grants, kill-switch relationships and personal connections
   are removed as FUN-89 decides.

2. **`license.expired`** deletes nothing (G-0012 §12.6). The records stay
   and retention keeps running. While the license has no access, the
   platform proxy refuses requests to the gateway (G-0012 §12.5), so the
   audit API is not reachable until the license is renewed.
3. **`license.data_purge_due`** with `data.productId` of the gateway: the
   gateway asks the platform for the tenant's license and purges only if
   it still has no access and its `dataRetainedUntil` equals the event's,
   so an event from an earlier expiry, or one redelivered after a renewal,
   is ignored. G-0012 §12.6 promises the data only to a renewal before
   `dataRetainedUntil`; from then on the purge is due, so a renewal racing
   with it has no claim to the data. The gateway records the purge as
   started for the tenant and refuses the tenant's requests from then on,
   so nothing writes new tenant data. It deletes all audit records,
   re-identifications and waiting calls of the tenant in batches, then the
   mapping and the erasure journal, and destroys the tenant key last
   (0013 §5.5). Each step is idempotent, so a crash resumes where it
   stopped; the purge record is removed when the key is destroyed. Outbox rows of the tenant not yet delivered are delivered
   or dead-lettered as usual; they carry only pseudonyms. The purge emits
   one event, defined with FUN-89, and none per record.
4. **Copies outside the gateway** follow their own retention: events
   delivered to tenant webhooks, SIEMs and Fundus Cloud, and exports
   (section 7). Deleting a mapping row makes their pseudonyms unlinkable
   through the gateway too, but does not delete them.
5. **Backups** keep deleted rows until they expire; the operator's backup
   retention bounds this, and the documentation (FUN-98) states it, as 0013
   §5.4 requires. After a restore, the journal is replayed (0013 §5.4) and
   open re-identifications are closed (section 3.4) before the gateway serves
   requests.

### 6. Retention

The open-source edition deletes audit records after a configurable period:

- `audit.retentionDays` in `fundus.config.yaml`, default **180**, minimum 1.
  This is the product's default. Where the EU AI Act applies to the
  tenant's use (a deployer of a high-risk AI system), Art. 26(6) asks for
  at least six months of the logs under the deployer's control, unless
  other law provides otherwise; operators decide whether it applies and
  whether they need longer or may keep less. The service logs a warning at
  start when the period is below 180 days.
- A daily job deletes final records whose `finishedAt` is older than the
  period, per tenant, in batches. Each batch is one transaction that
  deletes the records, the closed re-identifications whose closing (or
  revealing or rejection) is older than the period, and the mapping rows
  left without a pseudonym in any remaining record or open
  re-identification, and enqueues one `mcp_gateway.audit_records_expired`
  (`actor: system`; `data`: the cutoff and the three counts). A crash
  between batches therefore leaves no deletion without its event.
- Records cited by an open re-identification are kept until it is closed
  (at most 7 days plus the reveal window).
- Mapping rows are pruned without an erasure-journal entry, so the person
  gets a new pseudonym on their next call. This needs a `prune` operation
  in `@funduslabs/pseudonymization` that takes the subject lock and runs in
  the caller's transaction; until it exists, mapping rows stay.
- Rows that are not final are left to the sweeper of ADR 0002 §8.5 first.
- Delivered outbox rows follow the dispatcher's retention
  (`@funduslabs/events-server`).
- A per-tenant setting is not offered in the first release.

### 7. Reading and exporting

- The audit API (FUN-83) needs `mcp_gateway.read_audit` and returns the
  fields marked in section 1. It never resolves a pseudonym.
- Exports (JSON lines, OCSF) contain the same fields; the OCSF mapping and
  version are FUN-83's, with the pseudonym as the actor's user id and the
  `principalType` kept. Each export emits
  `mcp_gateway.audit_records_exported` with the real actor, the time range
  and the number of records, without the other filters (a filter can name
  a pseudonym, and the event would pair it with the reader). An export
  takes the records out of the gateway's retention and deletion; the
  documentation (FUN-98) says so.
- Reads through the API are not events.

## Consequences

- The record answers who (as a pseudonym), with which client, on which
  virtual server, server and item, with which decision and why, how long it
  took and how it ended, without any content of the call.
- Webhooks and SIEMs receive pseudonyms and no client, trace or request id
  for usage; audit readers see no client either.
  Identifying a person needs a re-identification with its approval trail,
  apart from the remaining links that section 2.8 lists.
- New event types, added to the README and to `mcp-gateway-contracts`
  (FUN-105): `reidentification_rejected`, `reidentification_closed`,
  `pseudonym_reidentified`, `audit_records_expired`,
  `audit_records_exported`, and the purge event of FUN-89. The planned
  `reidentification_requested` and `reidentification_approved` keep their
  names.
- `api.md` rule 9 is settled: `read_audit` is required for every audit
  read.
- Dependencies in `fundusstack`: `@funduslabs/pseudonymization` (with
  `forget` and `prune` running in the caller's transaction),
  `@funduslabs/approvals`, and the platform's delivery of its own events to
  products (0013 §5.1).
- Assigning a pseudonym adds one indexed lookup (and, on a person's first
  call, an insert) to the transaction of the first audit write. The
  benchmark of FUN-78 measures it; a cache needs an amendment.
- Writing `clientName` needs the application's name from the platform;
  the gateway may cache names per application for a short time.
- Decisions taken as the more restrictive option and open to revision:
  - no self-view of one's own records (section 4);
  - resource URIs, input field names and URL hosts not recorded
    (section 1);
  - the kill-switch scope not recorded on `stopped` rows (section 1);
  - the client and `traceId` not in the audit API or exports, no client
    filter (section 2);
  - the target of a person kill switch not in its event (section 2.3);
  - connection events pseudonymised (section 2.4);
  - re-identification cites records, reveals once, within 24 hours;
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
- **Client id in the audit API or in the call events:** useful for SIEM
  rules and filters per client, but an application with a single user
  identifies that user (0013 §4); the client name serves the same filters.
- **Recording resource URIs or tool arguments:** better forensics, but the
  log would hold content and personal data of the call, which the works
  council and the decided scope exclude.
- **Recording which kill switch stopped a call:** more precise, but a
  person stop would mark that person's pseudonym directly.
- **Pseudonymising the person in administrative events** (a person kill
  switch): closes one timing link, but whoever stops a person must be able
  to see and release whom they stopped, and 0013 keeps administrative
  actions named.
