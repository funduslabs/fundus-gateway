# Data and pseudonymisation

What the Fundus Gateway records about the people who use it, who can
see it, how a person is re-identified, and when data is deleted. It is
written for works councils and data protection officers who review the
gateway before it is introduced, and for the administrators who answer
their questions. This guide says what is built today.

The gateway is self-hosted: everything below is stored in the operator's
own PostgreSQL. Nothing is sent to Fundus or to any other third party,
unless the operator forwards events or exports the audit log to a system
of their own ([SIEM export](./siem-export.md)).

## Contents

1. [In short](#1-in-short)
2. [What is stored](#2-what-is-stored)
3. [The pseudonym](#3-the-pseudonym)
4. [Re-identification (four eyes)](#4-re-identification-four-eyes)
5. [What remains linkable](#5-what-remains-linkable)
6. [Who can see what](#6-who-can-see-what)
7. [Deletion](#7-deletion)
8. [Requests of data subjects](#8-requests-of-data-subjects)
9. [What the operator decides](#9-what-the-operator-decides)

## 1. In short

- The gateway records **that** a call happened (who as a pseudonym, which
  tool on which server, whether it was allowed, how it ended, how long it
  took), never **what** was sent or returned. Tool arguments and results
  pass through the gateway to and from the target system, as they must,
  but are not written to the audit record, events or logs
  ([2.6](#26-what-passes-through-and-what-leaves-the-gateway)).
- People appear in the audit log and in its export only under a
  **pseudonym** (`psn_…`), MCP clients only under a **label** ("Client 1",
  "Client 2", …, or "Console"). Readers of the audit log do not see names, email
  addresses, user ids, or the id or name of the MCP client used.
- Finding out who is behind a pseudonym needs a **re-identification**:
  one person requests it with a reason, a second person approves it, and
  the requester sees the identity once. Every step is recorded.
- Administrative actions (approving a server, granting a tool, stopping a
  person) are recorded with the administrator's **real identity** (their
  user id): they are accountable for them.

## 2. What is stored

### 2.1 Audit record: one per call

One record per tool call that reaches the gateway's checks, in the table
`gateway.audit_record` of the operator's database. Requests that never
name a callable tool (malformed parameters, an unknown tool name, protocol
errors) get no record; they appear only in the request traces and metrics.

| Field                                                                                    | Content                                                                                                                              | Shown to audit readers |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- |
| `id`, `tenantId`                                                                         | the record and the organisation                                                                                                      | yes                    |
| `startedAt`, `finishedAt`, `durationMs`, `upstreamDurationMs`                            | when, and how long (in total and waiting for the target system)                                                                      | yes                    |
| `principalType`                                                                          | `user` or `service_account`                                                                                                          | yes                    |
| `principal`                                                                              | a person: their **pseudonym** `psn_…`; a service account: its id `sac_…`                                                             | yes                    |
| `client`                                                                                 | the MCP client used, by its **label** in the organisation ("Client 2"), or "Console"; empty without a client                         | yes (see 2.4)          |
| `clientId`, `clientName`                                                                 | the MCP client (OAuth application) behind the label; `clientName` stays empty until the platform offers the lookup                   | **no** (see 2.4)       |
| `virtualServerId`, `serverId`, `itemId`, `exposedName`, `upstreamName`, `definitionHash` | which tool on which server, in which approved version                                                                                | yes                    |
| `method`, `itemType`                                                                     | e.g. `tools/call`, `tool`                                                                                                            | yes                    |
| `decision`, `reason`, `permission`                                                       | allowed, denied or observed, why, and which permission was checked                                                                   | yes                    |
| `credentialKind`                                                                         | `personal`, `shared` or `none`: how the target system was reached; never which connection                                            | yes                    |
| `outcome`, `errorCode`, `isUpstreamError`                                                | succeeded, failed, denied, timed out, …; the error code                                                                              | yes                    |
| `rounds`, `inputRequests`                                                                | for calls with follow-up questions: their type and whether answered, never the answers; `1` and empty until such calls are supported | yes                    |
| `requestBytes`, `responseBytes`                                                          | sizes only; `responseBytes` stays empty for now                                                                                      | yes                    |
| `traceId`                                                                                | to find the gateway's technical logs of the call                                                                                     | **no** (see 5)         |

**Never stored** in the audit record, in events or in logs: tool arguments,
tool results, prompt contents, resource contents and resource URIs, the
answers a person gives to a tool's questions, the field names and URLs of
such questions, the person's user id, name, email address, IP address and
user agent, the id of their personal connection, and the reason an
administrator gave for stopping someone.

### 2.2 Connections: a person's account at a target system

Where a target system (e.g. Jira) is used with each person's own account,
the person connects it once ("My connections"). The gateway stores, per
person and server, in `gateway.connections_connection`: the person's
platform **user id**, the OAuth access and refresh token (**encrypted**
with the operator's key), the target system's issuer and client, the
scopes granted, when it was connected and when last used. Only the gateway uses the tokens, only for that person's calls
and for checking the server's tool definitions. The person sees and
revokes their connections; administrators see no list of them, only the
pseudonymised events `connection_created` and `connection_revoked`.
Revoking deletes the tokens at once, even if the target system does not
confirm the revocation.

### 2.3 Events

A call changes nothing, so it is no event: it is recorded only in the
audit log, which a SIEM imports as an export
([SIEM export](./siem-export.md)). Only changes of state are events. They
stay inside the platform unless the tenant subscribes a webhook, and they
never carry the client, the trace id, sizes, or anything of the "never
stored" list.

Administrative events (server approved, tool granted, kill switch
triggered, …) carry the administrator's user id (`usr_…`) as actor, never a
name. A grant carries the id of whom it was granted to; a kill switch that
stops a person does **not** carry the person in its event. Events the
gateway emits itself (a closed re-identification, a changed definition
found by a check) have the actor `system`.

### 2.4 Why the client is shown only by a label

A dynamically registered MCP client may be used by a single person, and
its name is chosen by whoever registers it ("Jane's agent"), so it can
identify a person. Audit readers still need to tell clients apart, so the
gateway gives every client of an organisation a **label**, "Client 1",
"Client 2", …, numbered in the order the client first appeared in the
audit log (`gateway.audit_client`). The label never derives from the
client's id or name, stays the same for the client, and is not reused.
A call a person makes in the console itself, with their browser session,
has the label "Console", the same for everybody and without a number.
Audit readers see the label in the list, the details, the filter
(`filter[client]`) and both exports (in OCSF as `src_endpoint.name`).

The client's id (the claim `client_id` of the token, recorded for the
audit log only and never used for a decision) and its name are kept in
the record but not shown to audit readers, not exported, not filterable,
and not in events. They are disclosed only to the requester of an
approved re-identification, with the label, for the records the request
cites. The kind of application (Claude, Cursor, …) and its registered name
are not shown yet: they need a lookup of registered clients in the
platform, which comes later. Like a pseudonym, a label of a client with a
single user still links that user's calls to each other.

### 2.5 Other data the gateway holds

Configuration (servers, virtual servers, grants, kill switches, approvals
with the approver's comment and whose server it is, and every change of the
gateway settings with who made it, by user id, as evidence that two people
were involved; both are kept until the organisation's data is deleted), and, during a call with follow-up questions,
the question's schema until the call ends. For whoever took the guided tour
of the console, it holds by user id how far they got (`tours_tour`: status,
focus, step and how they made their own call, without times), so that they can continue it; only the person can read it, and
it is deleted with the person and with the organisation's data. The events of
the tour name nobody. For each day a service asked the tool-call totals of
([2.7](#27-tool-call-totals-for-services)), it holds the answer it gave: the
day, three numbers and a SHA-256 digest of the organisation, the day and the
counted user ids. The digest names nobody, but whoever reads the database and
knows the user ids of a small organisation can find out by trying which of
them were counted. Who the people are (name,
email, teams) is held by the platform, not the gateway.

### 2.6 What passes through, and what leaves the gateway

- **To the target system:** the tool's arguments, and the credential it
  needs: a shared secret of the platform's secret store, or the person's own
  OAuth token for their connection. The target system sees the person's
  activity under their own account there; that is the point of a personal
  connection.
- **To the target system's authorization server:** when a person connects
  or revokes an account, and when the gateway renews a token.
- **To the platform:** the events and relationship changes, and permission
  checks.
- **To the operator's telemetry collector**, only when `telemetry.otlp` is
  configured: request traces and metrics (routes, durations, status; no
  arguments or results).
- **Logs** (stdout): no line per request; what is logged while a request
  is handled (failures, server errors) carries the caller's platform user
  id (`sub`) and organisation, never a pseudonym, an argument or a
  result.

### 2.7 Tool-call totals for services

A service that the operator installed and the organisation has enabled can
ask how many tool calls the users it names made on a finished day (UTC). It
learns three numbers for all of them together: successful, failed and
blocked calls. It learns no pseudonym, no tool, no server and nothing about
one person, and the audit log stays as it is: the gateway looks up the
pseudonyms of the named users for the count only, and creates none.

- **No numbers for few people.** There are none when fewer than five of the
  named users made calls, or when one of them made more than 80 % of the
  calls. The answer does not say which, or how many people were counted.
- **One answer per day.** The gateway counts a day once and keeps the
  answer. The same users get it again; any other users get no numbers for
  that day, so nobody learns a person's calls from two lists that differ by
  that person. Only the last seven finished days can be asked for.
- **People only.** Calls of service accounts never count. A call an
  application makes for a person counts as that person's.
- **Who may ask.** No person can, not even an owner, and no service account
  of the organisation: the permission cannot be granted. Without such a
  service, nobody can.

What remains possible: a service that already knows the calls of all counted
people but one can work out the last one's, and lists that change from day to
day allow estimates. The three numbers are not protected singly: a small
number of blocked calls may come from one person, though not from whom. Which
users a service may name, for example only those who agreed, is for that
service to ensure.

### 2.8 What the console tells the platform

The console neither records nor sends anything about what a person does in it. The platform it runs in can have a
module that does, for people who agreed. For that case the console says what may be seen:

- **Recordings of the screen.** Only fixed texts of the console are readable. Names of servers, tools, teams and people,
  reasons and everything a person enters are masked. A call in the audit log and the pages for re-identification are
  masked with all of their content. The registration of a server and its credentials are not in a recording at all.
- **Usage events.** The console reports that one of six flows was started, completed, refused or left: registering a
  server, creating a virtual server, deciding a request, changing access, stopping something and connecting an account.
  An event has the name of the flow, how long it took and, for a refusal, the code of the error. It has no name, no id
  and no text a person entered.

Without such a module, nobody receives any of it.

## 3. The pseudonym

- **One per person, per organisation and product.** A person's calls carry
  the same pseudonym, so patterns (e.g. many refusals) can be seen without
  knowing who it is. Pseudonyms are random; they are not derived from the
  user id and cannot be computed back.
- **The mapping** from pseudonym to user id is stored encrypted, with a
  key per organisation that the gateway generates and stores encrypted
  with the organisation's data key (`keyManagement`).
  The gateway finds a person's pseudonym through a keyed lookup on each
  call and reads the user id from the mapping only for a reveal.
- **Service accounts are not pseudonymised**: they are not people.
- **Logs and traces** of the gateway carry neither the user id nor the
  pseudonym.

## 4. Re-identification (four eyes)

Re-identification answers "who is behind this pseudonym?" for a concrete
occasion, such as a security incident. It is done through the API today
(`/api/gateway/v1/reidentifications`, the console follows).

1. **Request.** A person with both `gateway.read_audit` and
   `gateway.reidentify_audit` cites 1 to 100 audit records of one
   pseudonym and states a reason (20 to 2,000 characters).
2. **Approve or reject.** A **different** person with both permissions
   approves or rejects it, with a comment. They see the reason and the
   cited records, never the identity. A request neither approved nor
   rejected within 7 days is closed.
3. **Reveal, once.** Only the requester can reveal the identity, once,
   within 24 hours of the approval (`audit.reidentification.revealWindowHours`,
   1 to 168). They see the user id, the display name (if the platform lets
   them see that user) and the MCP client of each cited record, with the label the log shows for it. A second
   reveal is refused; an approval not revealed in time is closed.

**Rules that hold throughout:**

- Requester and approver are two different user accounts; service
  accounts and AI agents (any request made through an OAuth application)
  can do none of the steps, so "four eyes" means two accountable user
  accounts.
- The answer covers **every** record of that pseudonym, not only the cited
  ones: the pseudonym is stable. The approver judges the request knowing
  this.
- Every step is an event naming the requester or approver by user id
  (closing by deadline or erasure: the actor `system`):
  `reidentification_requested`, `…_approved`, `…_rejected`, `…_closed`,
  and `pseudonym_reidentified` for the reveal. No event carries the
  pseudonym, the record ids, the reason or the comment, and the identity is
  written into no event, log or record.
- Holders of only `read_audit` see neither the requests nor whether a
  pseudonym was re-identified.
- A request about a person who has since been deleted is refused (or
  closed) as `subject_erased`.
- After a database restore, every open request from before the restore is
  closed (operator setting `audit.reidentification.restoredAt`), so a used
  approval cannot be used again.

## 5. What remains linkable

Pseudonymisation does not make re-identification impossible for everyone
in every situation. These links remain and are accepted by design:

- **Kill switches and grants.** Whoever stops a person
  (`gateway.use_kill_switch`) knows whom they stopped, and that
  pseudonym's `stopped` refusals from then on point to the person. A grant
  to a single person, followed by the first calls of one pseudonym, does
  the same for whoever reads the grants.
- **Timing with platform logs and events.** The platform's access log and
  sign-in events name the person of every request; the gateway's logs
  and traces carry the same trace id, and its log entries of a request
  the person's user id. Whoever reads both (typically the operator's
  administrators) can link a pseudonym to a person.
- **Context the reader already knows**, e.g. the only person who uses a
  tool.

Mitigation: give `read_audit`, `use_kill_switch`, tenant administration,
webhook administration and log access to different people where possible,
and restrict access to the platform's logs as you would restrict the
audit log.

## 6. Who can see what

| Role (permission)                                            | Sees                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every user (`gateway.use`)                                   | their own connections; the tools they may use; for a refused call, the reason and next step at the time of the call                                                                                                                                             |
| `gateway.read_audit`                                         | the audit log and its export, with pseudonyms and client labels, and the would-be-denial counts of observe mode; no client id or name, no identity                                                                                                              |
| `gateway.read_audit` + `reidentify_audit`                    | additionally: requests and approves re-identifications; the requester sees one identity after approval                                                                                                                                                          |
| `gateway.manage_servers`                                     | configuration and grants, with the grantee                                                                                                                                                                                                                      |
| `gateway.approve_servers`                                    | approvals and observe mode                                                                                                                                                                                                                                      |
| `gateway.manage_settings`                                    | the gateway settings and who changed them, by user id; `read_audit` reads both too                                                                                                                                                                              |
| `gateway.use_kill_switch`                                    | kill switches, with the person stopped                                                                                                                                                                                                                          |
| Services the operator installed and the organisation enabled | the tool-call totals of a day for the users they name ([2.7](#27-tool-call-totals-for-services)); no single call, person or pseudonym                                                                                                                           |
| Webhook administrators (`platform.manage_webhooks`)          | can forward every event type to a system of their choice: pseudonymised connection events, and administrative events with the user ids of administrators and grantees. Calls are no events. Webhooks filter by event type only, not by the audience of an event |
| Operators of the installation                                | the database, backups, the master key that protects every tenant's pseudonym key, and the logs of every service                                                                                                                                                 |

A person cannot read their own audit records in this release; "why was my
call blocked?" is answered by the error the person's client shows at call
time. See [8](#8-requests-of-data-subjects) for access requests.

## 7. Deletion

**As designed**:

| Trigger                                                                                        | What happens                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A person is deleted in the platform                                                            | Their pseudonym mapping is deleted and noted in the erasure journal; their open re-identifications are closed, their grants and connections removed. Their past audit records and events keep the pseudonym, which no longer leads to anyone, and no new mapping is created for them |
| Retention period passes (planned `audit.retentionDays`, proposed default 180 days)             | Audit records older than the period are deleted daily, with closed re-identifications and unused mappings, and one `audit_records_expired` event per batch                                                                                                                           |
| The organisation is deleted, or the gateway's data of it after the gateway was disabled for it | All the organisation's audit records, re-identifications, mappings and its pseudonym key are deleted. The ID of the organisation stays for 30 days with the ID of the event that asked for it. When only the gateway's data goes, a `tenant_data.purged` event says so               |
| A service asks the tool-call totals of a new day                                               | The stored answers for days that can no longer be asked for (more than seven days back) are deleted                                                                                                                                                                                  |
| A person revokes a connection                                                                  | Its tokens are deleted at once                                                                                                                                                                                                                                                       |
| A server is removed                                                                            | Its connections are removed                                                                                                                                                                                                                                                          |

**Built today:** connection revocation, server removal, the deletion of old tool-call totals, the handling of a
deleted person and the deletion of an organisation's data, when the operator
has set `platform.webhookSecret` and subscribed the gateway to the
platform's events (`platform.internalSubscribers`,
[operator guide](./operator-guide.md)). In detail:

- a person deleted in the platform loses their grants, the kill switches
  naming them, their connections (revoked at the target where it supports
  that) and their pseudonym mapping, which is noted in the erasure journal;
  their open re-identifications are closed. One `person_erased` event with
  counts records it, without the person or the pseudonym;
- a deactivated person's connections are revoked; their grants and
  pseudonym stay, and they connect again once reactivated;
- while the organisation is suspended or marked for deletion, or the
  gateway is disabled for it, the gateway stops listing the tools of its
  servers and deletes nothing; it starts again once both are active;
- when the platform deletes the organisation, or the gateway's data in it
  (`platform.tenant.purge_due`, `platform.product.purge_due`), the gateway
  deletes all the organisation's data, its pseudonym keys included, and
  confirms it to the platform. When only the gateway's data goes, it also
  sends `gateway.tenant_data.purged`. For a deleted organisation it
  sends nothing, since the platform takes no event of it any more, and
  deletes its outbox too. For 30 days one row keeps the ID of the
  organisation and of the event, so that an event that arrives again has
  no second effect.

Until the retention job ships, audit records are kept until the operator
deletes them. Without `platform.webhookSecret`, deleting a person does not
reach the gateway: their mapping stays and a four-eyes re-identification
of their pseudonym still reveals their (former) user id. The mapping
cannot be erased safely by hand: it is found only through a keyed lookup
of the user id, which the gateway computes, so do not edit the
pseudonymisation tables (`gateway.audit_pseudonym_*`) directly.

**Copies outside the gateway** follow their own retention and are not
deleted by the gateway: events in a SIEM or other webhook receiver, audit
exports, and backups. Once a mapping is deleted, the pseudonyms in those
copies no longer lead to the person through the gateway either.

**Backups** keep deleted data until the backup itself expires. The
erasure journal is kept apart from the backups, so once erasures are
recorded in it, restoring an old backup does not bring a deleted person's
mapping back into use
([operator guide](./operator-guide.md#9-backups-and-restore)). State the
backup retention in your records of processing.

**Retention.** 180 days are proposed as the default once the
retention job ships; until then the gateway deletes no audit record by
itself. Which period applies to your use (for example under the EU AI Act
for deployers of high-risk AI systems, or under other law) is for the
controller to decide.

## 8. Requests of data subjects

The gateway is operated by the organisation that installs it; that
organisation is the controller, and requests go to its data protection
officer.

- **Access (GDPR Art. 15).** A person cannot query their own records, and
  the gateway offers no search from a person to their pseudonym: a
  re-identification goes only from a pseudonym to a person. A data
  protection officer can answer an access request from the audit log only
  where the person's pseudonym is already known (for example from an
  earlier re-identification); then they export its records
  (`filter[principal]=psn_…`), which is recorded as an event. Tooling for
  access requests is planned with the self-view. The person's
  connections are visible to them under My connections.
- **Erasure (Art. 17).** Deleting the person in the platform triggers the
  erasure described in [7](#7-deletion).
- **Rectification.** The gateway offers no way to change audit records;
  whether a record is inaccurate personal data is for the controller to
  assess.

## 9. What the operator decides

| Setting or practice                                              | Where                                                                     |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Who holds `read_audit`, `reidentify_audit`, `use_kill_switch`    | roles in the platform ([operator guide](./operator-guide.md#5-first-run)) |
| Reveal window of re-identifications                              | `audit.reidentification.revealWindowHours`                                |
| Retention of audit records                                       | planned `audit.retentionDays`, once the retention job ships               |
| Importing the audit log into a SIEM, and that system's retention | audit export ([SIEM export](./siem-export.md))                            |
| Backup retention                                                 | the operator's backups                                                    |
| Access to the platform's and the gateway's logs                  | the operator's infrastructure                                             |
| Observe mode (log who would be refused, without refusing)        | per server, `approve_servers`                                             |

A works agreement typically fixes these, together with the purpose of the
log (security and compliance, not performance monitoring of individuals)
and the occasions that justify a re-identification.
