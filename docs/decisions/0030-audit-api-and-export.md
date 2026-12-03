# 0030: The audit API, "why was this blocked?" and the export as JSON and OCSF

- Status: accepted
- Date: 2026-12-03
- Builds on: [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §1, §2, §4, §7,
  [ADR 0022](./0022-audit-write-path.md),
  [ADR 0023](./0023-kill-switch.md),
  [G-0013](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0013-code-first-services.md)

## Context

ADR 0003 fixed what an audit record holds, that the audit API needs
`mcp_gateway.read_audit`, shows the fields marked there and never resolves
a pseudonym, and that every export is an event; it left the operations,
their filters, the explanation of a decision and the OCSF mapping and
version to FUN-83. Security reads the log to see which agents reach which
systems, compliance and internal audit export it, and administrators answer
"why was this blocked?".

## Decision

### 1. Operations

Code first (G-0013), tag `audit`, all with `mcp_gateway.read_audit`:

| Operation            | Path                           | What                                                             |
| -------------------- | ------------------------------ | ---------------------------------------------------------------- |
| `listAuditRecords`   | `GET /v1/audit-records`        | a page of records, newest first, with the filters of section 2   |
| `getAuditRecord`     | `GET /v1/audit-records/{id}`   | one record with the explanation of its decision (section 3)      |
| `exportAuditRecords` | `GET /v1/audit-records/export` | a time range as JSON lines of records or OCSF events (section 4) |

The resource type is `audit-records`. Its attributes are the fields of
ADR 0003 §1 marked for the API, with `tenantId`, and `explanation`; the
virtual server, server and tool or prompt are relationships. `clientId`,
`clientName` and `traceId` are never in a response or an export. Reads are
not events.

Without `mcp_gateway.read_audit` the list is empty, a record is `404` and an
export is empty and emits no event, as every list of the gateway behaves
for a reader without the permission (api.md rule 4). A person cannot read
their own records without it (ADR 0003 §4).

### 2. Filters and order

`filter[from]` (inclusive) and `filter[to]` (exclusive) bound `startedAt`,
as ISO 8601 timestamps with an offset and at most milliseconds, the
precision of a record; `to` must be after `from`.
`filter[decision]`, `filter[reason]` and `filter[outcome]` take the values
of ADR 0003 §1; `filter[virtualServer]`, `filter[server]`, `filter[tool]`
and `filter[principal]` take ids, the last a pseudonym `psn_…` or a service
account id `sac_…`. Comma means "any of"; a list filter sent without a
value is a `400`, since dropping it would widen a list or an export
unnoticed. `sort` knows `startedAt`; the
default is newest first, paged by cursor.

**No filter by client.** The ticket asked for one, but ADR 0003 §2.7 keeps
the client out of the API, because a client with a single user names that
user. `filter[client]` is an undeclared parameter and answers `400`. A
filter by a client category the platform controls can come with the
revision ADR 0003 §2.7 names.

### 3. "Why was this blocked?"

`explanation` has four members:

- `rule`: the reason of the record, except a call admitted only by observe
  mode, which is `observe_mode` (a would-be denial for a missing grant);
- `permission`: the per-object permission evaluated, as in the record;
- `summary`: what happened, in a sentence, with what the outcome adds for
  an allowed call that did not succeed (failed, timed out, cancelled,
  abandoned, unknown);
- `nextStep`: what to do and which tenant-wide permission does it; `null`
  for an allowed call.

| Rule                 | Summary (short)                                                 | Next step                                                                     |
| -------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `granted`            | the caller holds the permission                                 | none                                                                          |
| `observe_mode`       | allowed only by observe mode; would have been denied            | grant (`manage_servers`), or deny once observe mode ends                      |
| `permission_missing` | the caller lacks the permission                                 | grant it (`manage_servers`); the catalog shows the caller                     |
| `awaiting_approval`  | the item or server awaits (re-)approval                         | approve it (`approve_servers`)                                                |
| `stopped`            | stopped by an administrator: a kill switch or a blocked server  | `use_kill_switch` releases a kill switch; `approve_servers` unblocks a server |
| `server_unchecked`   | the gateway has not reached the server in its recent checks     | make the server reachable; repeat after a successful check                    |
| `connection_missing` | the caller has not connected their account to the target system | connect it under My connections                                               |
| `invalid_request`    | the request was invalid                                         | correct it in the client, or remove the item                                  |
| `input_refused`      | the server asked for input the gateway does not pass on         | ask the server's owner to change the tool                                     |

The texts are English and fixed in the service; the console may show its
own text per rule. A `stopped` record does not say which kill switch or
block applied, nor its reason (ADR 0003 §1); the explanation names both
possibilities and where to look. The explanation describes the record, not
the present: whether the cause still holds is read from the kill switches,
grants and approvals.

### 4. Export

`GET /v1/audit-records/export?format=json|ocsf&filter[from]=…` takes the
filters of the list; `filter[from]` is required, so every export states the
range its event names. The range ends at `filter[to]` or at the time of the
export, whichever is earlier, and holds only the records that reached their
final state by then (`finishedAt` not after the end); a call still running
at the end of the range is not exported. The answer is
`application/x-ndjson`, one JSON object per line, oldest first, with
`Content-Disposition: attachment` and `Cache-Control: no-store`.

- **One snapshot.** The export opens a read-only tenant transaction on one
  snapshot (`repeatable read`) on a pool of its own
  (`database.exportPoolSize`, default 2, apart from `poolSize`), counts the
  records in it and streams them
  from it in batches of 500, written as they are read, so the file holds
  exactly the records the event counts, whatever commits or the retention
  job deletes meanwhile, and no export holds its records in memory. The
  snapshot holds one connection of the export pool while the client
  downloads, so exports neither wait on the pool of calls, where the event
  is written, nor starve it; further exports wait for a free connection; PostgreSQL
  ends it after a minute without a read
  (`idle_in_transaction_session_timeout`), and it closes when the stream
  ends, fails or the client goes away. A batch that fails ends the stream
  with an error; the client sees a truncated download and exports again.
- **The event first.** Before the first record leaves the gateway, a
  separate transaction commits `mcp_gateway.audit_records_exported` with
  the real actor, the format, `from`, `to` and `recordCount` from the
  snapshot, never the other filters (ADR 0003 §7). An export that fails
  while streaming has still been recorded.
- **JSON** lines are the record's `id`, the fields of the API and
  `virtualServerId`, `serverId` and `itemId`, without `explanation`.

### 5. OCSF mapping

Version **OCSF 1.10.0**, class **API Activity** (`class_uid` 6003, category
Application Activity, 6) with the profile **Security Control**, because the
gateway is a control that allows or denies a call to an API. Each line
validates against the JSON schema of that class and profile, which the
features check with a copy in `apps/service-mcp-gateway/test/support/ocsf/`.

| OCSF attribute                         | From the record                                                                                                                                                                                                     |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `activity_id`, `activity_name`         | `tools/call` 99 `Call`; `prompts/get`, `resources/read` 2 `Read`; `completion/complete` 99 `Complete`                                                                                                               |
| `type_uid`, `type_name`                | `600300 + activity_id`, `API Activity: <activity_name>`                                                                                                                                                             |
| `time`, `start_time`, `end_time`       | `startedAt`, `startedAt`, `finishedAt` (epoch milliseconds)                                                                                                                                                         |
| `duration`                             | `durationMs`                                                                                                                                                                                                        |
| `action_id`, `action`                  | `allowed` 1 `Allowed`, `denied` 2 `Denied`, `observed` 3 `Observed`                                                                                                                                                 |
| `disposition_id`, `disposition`        | `allowed` 1 `Allowed`, `denied` 2 `Blocked`, `observed` 15 `Detected` (a would-be denial, not enforced)                                                                                                             |
| `severity_id`, `severity`              | `allowed` 1 `Informational`, `observed` 2 `Low`, `denied` 3 `Medium`                                                                                                                                                |
| `status_id`, `status`, `status_detail` | `succeeded` 1 `Success`; `unknown` 0 `Unknown`; otherwise 2 `Failure`; `outcome`                                                                                                                                    |
| `status_code`                          | `errorCode` as text                                                                                                                                                                                                 |
| `message`                              | `explanation.summary`                                                                                                                                                                                               |
| `actor.user`                           | `uid`: `principal` (the pseudonym or the `sac_…` id); `type_id` 1 `User` or 4 `Service`                                                                                                                             |
| `actor.authorizations[0]`              | `decision`: `decision`; `policy.uid`, `policy.name`: `permission`                                                                                                                                                   |
| `api.operation`, `api.request.uid`     | `method`, the record's `id`                                                                                                                                                                                         |
| `api.service.uid`                      | `serverId`                                                                                                                                                                                                          |
| `api.response`                         | `code`: `errorCode`; `error`: `reason` of a denied call                                                                                                                                                             |
| `src_endpoint.name`                    | `mcp-client`: the client is not named (ADR 0003 §2.7), and no address is recorded                                                                                                                                   |
| `resources[]`                          | the virtual server, the server and the item (`uid`, `type`, the item's exposed name as `name`)                                                                                                                      |
| `metadata`                             | `version` `1.10.0`, `profiles` `["security_control"]`, `product` Fundus MCP Gateway, `uid`: the record's `id`, `tenant_uid`, `log_name` `audit`                                                                     |
| `unmapped`                             | `principalType`, `decision`, `reason`, `outcome`, `itemType`, `upstreamName`, `definitionHash`, `credentialKind`, `upstreamError`, `rounds`, `inputRequests`, `upstreamDurationMs`, `requestBytes`, `responseBytes` |

Attributes without a value are left out. The OCSF export therefore holds
the same fields as the JSON export.

## Consequences

- Security, compliance and administrators read and export the log through
  the API and the SDK (`auditRecords`); the console (FUN-96) builds on it.
- SIEMs get the same OCSF shape from an export; live forwarding stays the
  platform's tenant webhooks for the call events (ADR 0003, FUN-98).
- Decisions taken as the more restrictive option and open to revision: no
  filter by client; no explanation of which kill switch stopped a call; an
  export without the read permission is empty rather than `404`; calls
  still running are not exported.
- A later OCSF version is a new mapping version; the `metadata.version` of
  each line says which one a file follows.

## Alternatives considered

- **`POST /v1/audit-record-exports` as a resource with a download link:**
  allows resuming and a stored file, but stores exported data in the
  gateway, which ADR 0003 keeps out of retention. A streamed `GET` keeps
  nothing.
- **One read-committed transaction per batch:** holds no connection
  between batches, but a call finalised between the count and a later
  batch would be exported without being counted. The snapshot keeps the
  event exact; the idle limit bounds what an abandoned download holds.
- **Committing the event in the export's own transaction:** exact as well,
  but the event would commit only after the data left the gateway.
- **OCSF Authorize Session or Application Lifecycle classes:** API Activity
  is the class for a call to an API by an actor, and Security Control
  carries the allow or deny decision.
