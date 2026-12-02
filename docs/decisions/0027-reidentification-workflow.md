# 0027: The re-identification workflow

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §3, §5,
  [ADR 0009](./0009-server-approval-and-status.md) (approvals),
  [ADR 0022](./0022-audit-write-path.md) (records, pseudonyms, erasure journal),
  [fundusstack 0013](https://github.com/funduslabs/fundusstack/blob/main/docs/decisions/0013-pseudonymization-and-the-pseudonymous-actor.md) §1.3, §5

## Context

ADR 0003 §3 decides what a re-identification is: a person cites audit
records of one pseudonym with a reason, a different person approves or
rejects, the requester reveals the identity once within a window, and
every step is an event without free text. FUN-84 builds it on
`@funduslabs/approvals` and `@funduslabs/pseudonymization`. Building it
needed decisions ADR 0003 leaves open:

- where the request, its reason and the decision are stored, and how they
  stay out of `/v1/approvals`, which approvers of servers read;
- which comment rules the approval follows;
- how the lock order of ADR 0003 §3.8 is kept, when the package offers its
  subject lock only by user id, which the gateway does not know for a
  pseudonym;
- how requests and approvals are closed when their time has passed;
- what the reveal answers, and when it fails.

## Decision

### 1. Storage

1. **The re-identification** is a row of `reidentifications_request`
   (`rid_…`): the pseudonym, the cited record ids, the requesting user, the
   status (`requested`, `approved`, `rejected`, `revealed`, `closed`), the
   close reason and the times. The identity is stored nowhere.
2. **The decision** is an approval request of `@funduslabs/approvals` in
   `approvals_request`, with the subject `{ type: "pseudonym", id: <psn_…> }`
   that `@funduslabs/pseudonymization` expects (`reidentificationSubjectType`)
   and the cited record ids as its snapshot. The reason and the approver's
   comment live there only; the re-identification resource reads them from
   it. `approvals_request` gains the subject type `pseudonym` and
   `expires_at`.
3. **`/v1/approvals` never shows them.** Its list keeps to the subject types
   `servers` and `tools`, and `GET /v1/approvals/{id}` answers `404` for any
   other, so holders of `manage_servers` or `approve_servers` see neither
   the reason nor that a pseudonym was re-identified (ADR 0003 §3.7). They
   are decided only through `/v1/reidentifications/{id}/approve` and
   `/reject`.
4. **One undecided request per pseudonym**: the approvals' index of open
   requests per subject refuses a second one with `409`
   `reidentification_open`, so a refused requester cannot ask a second
   approver in parallel. For the same reason the request takes no
   `Idempotency-Key`: a stored answer would hold the reason and the
   pseudonym outside this table and be replayed without checking the caller
   again. A retry after a lost answer is refused while the request waits;
   once it was decided, a retry is a new request with its own approval,
   and the first one is found in the list.
5. **Reads see one moment.** Every change locks the re-identification
   first; `GET` and the list read it `FOR SHARE`, so a read never pairs a
   request with an approval of another moment.

### 2. Who and with which rules

- Every operation, reads included, needs a person acting as themselves (a
  `user` without `act`) holding `mcp_gateway.reidentify_audit` and
  `mcp_gateway.read_audit`, checked fully consistent on every call. The
  request answers `403` (`permission_missing`, `person_required`), as it
  hides nothing; every operation on an existing re-identification answers
  `404`, and the list is empty.
- The approval policy is `four_eyes`, one approval, and a comment with
  **both** decisions (`decisionReason: always`), so every approval states
  why. ADR 0003 asks for a comment; requiring it for an approval too is the
  restrictive choice and can be revisited.
- Only the requester reveals (`403` `not_requester` for anyone else who may
  read the request).

### 3. Lock order without the user id

`@funduslabs/pseudonymization` takes its subject lock from the user id,
which the gateway only learns by revealing. Creating and deciding a request
therefore lock the pseudonym's **mapping row** (`FOR SHARE`) first, then the
re-identification and its approval; a missing row is `409`
`subject_erased` (and closes a waiting request as `subject_erased`).
`forget` deletes that row, so an erasure and a request serialise on it.
The reveal calls `reidentify`, which takes the subject lock and checks the
erasure journal itself before it reads the mapping; it answers
`pseudonym_not_found` for an erased person, which closes the request as
`subject_erased`.

The erasure journal is not checked when a request is created or decided:
that needs the user id. A mapping row left by an erasure whose transaction
rolled back is caught at the reveal, which is the only step that discloses
anything. The handling of `user.deleted` (FUN-89) must lock the mapping row
(`FOR UPDATE`) before it closes the pseudonym's open re-identifications, so
both orders agree.

### 4. Deadlines and the sweeper

- A request is created with an approval that expires after 7 days. After
  its approval, the reveal window is `audit.reidentification.revealWindowHours`
  (1 to 168, default 24), also passed to the pseudonymiser as
  `approvalMaxAgeMs`.
- `reidentifications_deadline` holds one row per open re-identification:
  its tenant, its id and when it is due, nothing else. Like the definition
  checks of ADR 0013 §4, its row-level security admits a transaction marked
  `app.reidentification_sweeper` to every tenant's rows, for reading only.
- Every `audit.reidentification.sweepInterval` (default 1 minute) each
  replica reads due deadlines and closes each re-identification in a
  transaction of its tenant, after locking it and reading its deadline
  again: `expired` (and its approval `expired`) when nobody decided,
  `not_revealed` when nobody revealed. Replicas may find the same
  deadline; the second finds it closed. Nothing is claimed. A closing that
  fails is left out of the replica's next ten rounds, so failing deadlines
  never hold back the ones behind them. A pending approval past its expiry
  can only expire, whatever the close reason (an erasure found after the
  7 days is still closed as `subject_erased`).
- Until the sweeper ran, an approval past its expiry is refused
  (`409` `approval_expired`) and a reveal past the window too (`409`
  `reveal_window_closed`); nothing is disclosed late.

### 5. The reveal

In one tenant transaction: the re-identification must be `approved`, of the
caller and within its window; `reidentify` takes the subject lock, resolves
the pseudonym and marks the approval used (a second use is `409`
`already_revealed`); then, with the re-identification locked, its state,
requester and deadline and the caller's permissions are checked once more,
so a reveal that waited for the lock past its window, behind the sweeper or
a revocation discloses nothing and its approval stays unused; the
re-identification becomes `revealed`; and
`mcp_gateway.pseudonym_reidentified` with the approval id only is queued.
After the commit the gateway reads the display name with the requester's
forwarded product JWT, as `GET /organization/users?filter[id]=…`: the
platform's access log records paths, so the user id is not written next to
the requester there. Any failure or a user the platform does not show them
gives `displayName: null`, never an error, since the reveal is spent. The answer is
`{ data: <re-identification>, meta: { identity: { userId, displayName, clients } } }`
with `Cache-Control: no-store`; `clients` names the client of each cited
record (ADR 0003 §2.7).

| Status | Code                            | When                                                |
| ------ | ------------------------------- | --------------------------------------------------- |
| `403`  | `not_requester`                 | anyone but the requester                            |
| `409`  | `already_revealed`              | revealed before                                     |
| `409`  | `reidentification_not_approved` | still requested, rejected or closed                 |
| `409`  | `reveal_window_closed`          | the window has passed                               |
| `409`  | `subject_erased`                | the person was deleted; the request is closed by it |
| `409`  | `reidentification_restored`     | requested before a recorded restore; closed by it   |

### 6. After a database restore

A backup taken after an approval and before its reveal brings back
`approved` without the record that the approval was used. The gateway
cannot detect a restore, so the operator records its time in
`audit.reidentification.restoredAt` before the gateway serves again, and
leaves it set. Then the pseudonymiser refuses every approval given before
it (`approvalsValidFrom`), deciding or revealing a re-identification
requested before it closes it as `restored` (`409`
`reidentification_restored`), and the sweeper closes every other one as
`restored` with its event within its first rounds. Until then, a request
from before the restore can still be read and keeps a new request for its
pseudonym `409` `reidentification_open`, but it is never decided or
revealed. The documentation of restores (FUN-98) names this step.

### 7. Participants and events

The requester and the approver are named in their events, as ADR 0003
§3.6 decides. A participant may be the person behind the pseudonym; the
events carry no pseudonym and no record id, so naming a participant pairs
nobody with a pseudonym.

## Consequences

- Events carry ids only; the features assert that the outbox holds neither
  the pseudonym, the cited records, the reason, the comment nor the user id.
- Re-identifications need no new permission and no SpiceDB object.
- Not built yet, as follow-ups:
  - detecting a restore without the operator's `restoredAt` (a restore
    marker in the database);
  - checking the erasure journal when a request is created or decided:
    `@funduslabs/pseudonymization` needs an eligibility check by pseudonym
    for it (section 3);
  - closing them as `subject_erased` on `user.deleted` (FUN-89, with the
    lock of section 3);
  - the fake platform of `@funduslabs/testing` serves no
    `GET /organization/users` with `filter[id]`, so the features prove the
    reveal with `displayName: null`; a display name needs that operation in
    the fake platform;
  - `clientName` is empty until the platform reports application names
    (ADR 0022 §5).

## Alternatives considered

- **A table of the module's own for the approvals:** keeps them away from
  `/v1/approvals` without a filter, but duplicates what
  `@funduslabs/approvals` stores and the shape `reidentify` reads.
- **The reason on the re-identification too:** easier reads, but two copies
  of free text that must never reach an event.
- **Closing late requests only when they are touched:** no background work,
  but a request nobody touches would never be closed and its event never
  emitted.
- **Several open requests per pseudonym:** lets two people investigate at
  once, but also lets a refused requester try other approvers in parallel.
