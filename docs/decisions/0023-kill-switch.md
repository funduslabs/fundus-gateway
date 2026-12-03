# 0023: The kill switch

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §1, §2, §6, §8,
  [ADR 0002](./0002-mcp-proxy-design.md) §9,
  [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §1, §2.3,
  [ADR 0011](./0011-tool-permissions-as-grant-records.md),
  [ADR 0014](./0014-catalog-api.md),
  [ADR 0020](./0020-call-path-authorisation.md),
  [ADR 0022](./0022-audit-write-path.md),
  [docs/api.md](../api.md) rules 2, 4, 6 and 7
- Amends: [docs/api.md](../api.md) rule 7 (releasing does not delete the
  resource), rule 6 and [ADR 0014](./0014-catalog-api.md) (a stopped tool is
  hidden, no longer listed as `unavailable`)

## Context

ADR 0001 §6 decides what a kill switch is in SpiceDB: `blocked` on a
server, a tool or a prompt for everyone (first the wildcards `user:*` and
`service_account:*`; since the amendment of ADR 0001 of 2026-12-03 a
relationship to the tenant's gateway), or
on the tenant's gateway for one user or service account. Every permission
of the call path subtracts it, nothing is cached, and the request that
triggers it returns only after SpiceDB applied it and its ZedToken is
stored. FUN-80 builds the API and wires it into the call path. These
questions were open:

- whether a kill switch is only a relationship or also a record, given that
  the ticket asks for active and past kill switches with who, when and why;
- how it is released, given that docs/api.md rule 7 said "releasing deletes
  the resource" while the ticket asks for a reason for the release and a
  history;
- how a refused call names the kill switch instead of a missing permission,
  since `tool#admit` alone cannot tell a stopped tool from a missing grant;
- what "the audit records the kill-switch reason" means, given that ADR 0003
  keeps the reason text and the scope out of the audit record;
- what happens when SpiceDB cannot apply the kill switch at once.

## Decision

1. **A module `kill_switches`** owns the table `kill_switches_switch` and
   the operations `triggerKillSwitch` (`POST /v1/kill-switches`),
   `listKillSwitches`, `getKillSwitch` and `releaseKillSwitch`
   (`POST /v1/kill-switches/{id}/release`), tag `kill-switches`. A row is
   the record of the `blocked` relationships of one target: its scope
   (`server`, `tool` or `person`), the server and tool, or the person
   (user or service account), the reason, who triggered it and when, and,
   once released, who released it, when and why.
2. **Scopes.** `server`, `tool` and `person`. Prompts are not stored yet
   (FUN-72); the prompt scope joins when they are, and the event catalogue
   already has it.
3. **Releasing is a command, not a deletion.** The release takes a reason,
   so it is `POST /v1/kill-switches/{id}/release` with `meta.reason`
   (conventions: commands are `POST /<resources>/{id}/<verb>` and return
   the resource), and the kill switch stays as the record of a past stop.
   Its status is `active` from the trigger, `releasing` from the release
   until SpiceDB confirmed the deletion of the relationships, then
   `released`. docs/api.md rule 7 is amended accordingly.
4. **One kill switch per target at a time.** A partial unique index over
   the target of every kill switch not yet `released` refuses a second one
   (`409` `kill_switch_exists`), so releasing one never deletes the
   relationship another one still needs. A tool and its server are
   different targets and can each be stopped. A released kill switch is
   `409` `kill_switch_released`; the target is stopped again with a new one.
5. **Who.** Triggering and releasing check `mcp_gateway/server#stop` on the
   server (or the tool's server) and `mcp_gateway/gateway#stop` for a
   person, both `mcp_gateway.use_kill_switch` in the first release (ADR
   0001 §1). A target that is missing, of another tenant or not stoppable
   is `404`, for a person too. A person must belong to the tenant, asked of
   SpiceDB like a grant's subject (`422` `subject_not_found`), and their
   tenant's gateway must be provisioned (`409` `gateway_not_provisioned`).
   Reads need `mcp_gateway.use_kill_switch` (docs/api.md rule 4): the list
   names the persons stopped and why.
6. **One transaction, answered once in effect.** The row,
   `mcp_gateway.kill_switch_triggered` and the `touch` of the relationships
   are written in one tenant transaction. A server or tool kill switch is
   queued with its server, which stores the ZedToken with the server and
   the tenant's gateway; a person's with the gateway. A release marks the
   row `releasing`, emits `mcp_gateway.kill_switch_released` once, and
   queues a deletion by filter (every `blocked` of the server or tool, or
   the person's on the gateway, which also succeeds once the person has
   left the tenant) with the kill switch itself, whose ZedToken store marks
   it `released`. Both answer only once SpiceDB applied the change; when it
   did not, the change stays in the outbox and the answer is `503`
   `relationships_not_applied` (as ADR 0011 §6). Releasing a `releasing`
   kill switch again queues the deletion again, without a second event.
   The events carry the kill switch's id, scope and the stopped item's ids,
   never the reason and never the person (ADR 0003 §2.3).
7. **The call path reads PostgreSQL first.** The tool `tools/call` resolves
   comes with whether a kill switch not yet `released` stops it or its
   server (`stoppedCondition`, one `exists` on an index of the kill switches
   in effect per server). Such a tool is refused before the evaluation with
   `-31003`, `data.reason: "stopped"`, in the precedence of ADR 0020 §2
   (the caller's admission first, then the tool's state, kill switch before
   approval), and the same check runs again before an outcome is passed on.
   `tools/list` and the catalog leave stopped tools out in SQL. So:
   - a refused call names the kill switch, not a missing permission, as
     ADR 0002 §9 requires, without its scope or reason;
   - a server or tool is stopped from the commit of the trigger, on every
     replica, even before SpiceDB applied the relationships (the `503`
     case), and stays stopped until SpiceDB confirmed the release: both
     edges fail closed;
   - SpiceDB still enforces it (`tool#admit` subtracts `blocked`), so
     nothing depends on the PostgreSQL check alone.
     A person kill switch is read from PostgreSQL too: every MCP request
     asks, at the same time as `gateway#admitted`, whether a person kill
     switch not yet `released` stops the caller (one indexed query in a
     tenant transaction), and refuses with `-31003` `stopped` when either
     says so (ADR 0020 §2). So a person stop held up in the outbox (the
     `503` case) refuses the person at once, and a delayed deletion of an
     older release, which the shared outbox does not fence yet (ADR 0011,
     Consequences), cannot lift a newer stop of any scope: PostgreSQL still
     holds it.
8. **The audit records `stopped`, not the reason.** A refused call's audit
   record and `mcp_gateway.tool_denied` carry the reason `stopped` and
   `errorCode` `-31003` (ADR 0003 §1, §2), which is what the ticket's "the
   audit records the kill-switch reason" can mean within ADR 0003: neither
   the reason text nor the scope of the kill switch is recorded with a call,
   since a person kill switch would mark that person's pseudonym. Who
   stopped what, when and why is read from the kill-switch API. The call
   path hands the audit write path of
   [ADR 0022](./0022-audit-write-path.md) the decision `denied` with reason
   `stopped` and the permission `mcp_gateway/tool#call` for a stopped tool
   or server, `mcp_gateway/gateway#admitted` for a stopped person, so every
   refusal leaves one record and one `mcp_gateway.tool_denied`.
9. **Kill switches go with their server or tool.** The table references
   both with cascading foreign keys, like grants (ADR 0011 §7): removing a
   server, or a tool its server no longer lists, removes their kill
   switches, while the removal deletes every relationship of them by
   filter. A person's kill switches stay until FUN-89 handles
   `user.deleted`.
10. **The catalog hides a stopped tool.** docs/api.md rule 6 and ADR 0014
    listed a tool stopped only in SpiceDB as `unavailable` until kill
    switches were stored. Now that they are, a stopped tool or a tool of a
    stopped server is left out of the catalog like one of a blocked server.

## Consequences

- "Stopped" in the console means stopped on every instance: PostgreSQL
  refuses the server's or tool's calls from the trigger's commit, SpiceDB
  from the answer on, and the release only lets calls through once SpiceDB
  confirmed it.
- A `tools/call` and a `tools/list` read one more `exists` per tool in the
  query they ran anyway, and every MCP request one indexed query for a
  person stop, in parallel with its first evaluation; no further request
  to the platform. FUN-92 measures it within the call path's budget.
- `mcp_gateway.kill_switch_released` is emitted when the release is asked
  for, like `permission_revoked` (ADR 0011 §5): it says the release was
  decided; the status of the kill switch says when it is in effect.
- A kill switch that stays `releasing` (the outbox gives up and the message
  is `dead`) keeps stopping its target until it is released again; it
  never lets calls through early.
- Decisions taken as the more restrictive option and open to revision:
  reads need `use_kill_switch`; one kill switch per target; the release
  needs a reason; a person outside the tenant cannot be stopped; the
  answer waits until SpiceDB applied the change; the audit records
  `stopped` without scope or reason.

## Alternatives considered

- **Relationships only, listed from SpiceDB:** no history, no reason, no
  ids for events and release, and no way to tell a stopped tool from a
  missing grant without a second evaluation.
- **`DELETE /v1/kill-switches/{id}` for the release:** a `DELETE` takes no
  reason and would lose the record of the past stop.
- **Telling a stopped tool apart with `tool#available` in the evaluation:**
  a fourth check per call that cannot tell a kill switch from a withdrawn
  approval, and nothing before SpiceDB applied the trigger.
- **Person stops in SpiceDB only:** no query per MCP request, but a stop
  held up in the outbox would let the person through after the trigger
  answered `503`, and a delayed deletion could lift a newer stop.
- **Emitting `kill_switch_released` once SpiceDB confirmed the release:**
  the event would follow the effect, but from the outbox dispatcher's
  store without the request's actor, and unlike `permission_revoked`.
- **Several kill switches per target, released together:** the
  relationship is shared, so releasing one would lift the others; a target
  stopped for a second reason is one kill switch with that reason.
- **Recording the scope or reason with the refused call:** more precise,
  but rejected by ADR 0003 (a person stop would mark the pseudonym).
