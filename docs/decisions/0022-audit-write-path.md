# 0022: The audit write path of a tool call

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0002](./0002-mcp-proxy-design.md) §8, §9,
  [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md),
  [ADR 0004](./0004-call-path-capacity-and-event-delivery.md),
  [ADR 0006](./0006-data-layer-and-outbox.md),
  [ADR 0017](./0017-tool-call-forwarding.md) §2,
  [fundusstack 0013](https://github.com/funduslabs/fundusstack/blob/main/docs/decisions/0013-pseudonymization-and-the-pseudonymous-actor.md) §5, §6

## Context

FUN-78 fills the audit step that ADR 0017 left empty: every `tools/call`
writes its record of ADR 0003 §1 and its one `FundusEvent` in one
transaction, pseudonymised with `@funduslabs/pseudonymization`. ADR 0002 and
ADR 0003 decide what is written and when; building it needed decisions
they leave open:

- which errors of the call path are calls of the audit log and which
  reason each one is;
- where the tenant keys of the pseudonymisation come from while the gateway
  has no Vault or Azure Key Vault provider (fundusstack 0013 §6 names them);
- where the erasure journal lives (fundusstack 0013 §5.3: outside the
  product database's backups);
- how the decision of the authorisation (FUN-76) reaches the record.

## Decision

### 1. When a record is written

1. **Forwarded calls: two writes.** As ADR 0002 §8.1 decides, an admitted
   call writes its `in_flight` record before the upstream request, with
   the pseudonym assigned in that transaction (ADR 0003 §2.1), and its
   final state with its one event in a second transaction, conditional on
   the record still being `in_flight`. The outcome reaches the client only
   after that commit. If the first write fails, nothing is forwarded and the
   client gets `-32603` (`not_recorded`); if the second fails, the client
   gets `-32603` saying the call may have run (ADR 0002 §9), and the record
   stays `in_flight` for the sweeper. Any other failure after the upstream
   request (the second look at the tool, an unexpected error) finalises the
   record as `unknown` with `-32603` and tells the client to check the
   target system before repeating the call.
2. **Calls that end before the forward: one write.** Refusals, and the
   failures of the gateway before the forward, insert the final record and
   queue the event in one transaction.
3. **A cancelled call** (the client went away, also while the result was
   checked) is finalised as `cancelled` with its event; the client is gone,
   so nothing is answered.
4. **The sweeper** of ADR 0002 §8.5 runs on every replica. An `in_flight`
   record gets a deadline in `audit_in_flight` in the same transaction:
   the call's upstream timeout plus `audit.sweeper.grace` (2 min), fixed
   when the call starts, so a timeout lowered on another replica sweeps no
   running call. The final write deletes it. Every `audit.sweeper.poll`
   (30 s) the sweeper reads the deadlines of every tenant through a
   read-only policy (`app.audit_sweeper`), like the definition checker's
   switch (ADR 0013 §4). That table holds ids and times only, so the switch
   reveals no record. It finalises each record past its deadline as
   `unknown` with its one event, in its tenant's transaction and conditional
   on the state, so a call that finishes late or another replica wins
   without a second event; a record that fails is left for the next round.
5. **An answer the gateway cannot pass on** (nested deeper than 512 levels,
   which `JSON.stringify` refuses) is `-31005` `upstream_protocol_error`
   before the call is recorded, so no succeeded call ends in a failed write
   to the client.
6. **An erased user** (`pseudonym_subject_erased`) gets `-32603` before any
   upstream request and no record, as ADR 0003 §2.1 decides.

### 2. What is a call, and its reason

| Situation                                                                                                           | Recorded                                                                                          |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| malformed `params`, an unknown exposed name, a tool its server no longer offers, `Mcp-*` header mismatch (`-32020`) | no: the tool never resolved or the request is a protocol error (ADR 0002 §8.2), in the access log |
| a caller `gateway#admitted` refuses (no `mcp_gateway.use`, a person stopped)                                        | `denied`, `stopped` or `permission_missing`, permission `gateway#admitted`                        |
| blocked server, awaiting approval, server unchecked, missing permission                                             | `denied` with that reason, permission `tool#call` (ADR 0020)                                      |
| invalid or unchecked arguments; a missing connection or credential                                                  | `denied`, `invalid_request` (`-32602`) or `connection_missing` (`-31004`)                         |
| an input request the gateway does not relay (`-31007`)                                                              | `denied`, `input_refused`, also after the forward                                                 |
| a tool that changed during the call (ADR 0013 §2.5)                                                                 | `denied` with the refusal (`awaiting_approval`, `stopped`, `invalid_request`)                     |
| a pinned input schema the gateway cannot use, a failed argument check (`-32603`)                                    | the call's decision, `failed`, `-32603`: the gateway failed, nobody refused                       |
| an upstream JSON-RPC error; a result with `isError: true`                                                           | the call's decision, `failed`, `upstreamError: true` (with the code for an error)                 |
| an upstream timeout; any other upstream failure (`401` of the target included)                                      | the call's decision, `timed_out` or `failed`, the gateway's code                                  |

The permission is the one the decision rests on (ADR 0020): `tool#call`,
or `gateway#admitted` for a caller refused as such.

### 3. Keys and erasure journal

1. **Keys from the configuration.** Until the gateway wires Vault and Azure
   Key Vault (the provider work after FUN-77), the tenant keys come from
   `audit.pseudonymKeys` in `fundus.config.yaml`: per version, base64 of 32
   random bytes, as a `${env:…}` or `${file:…}` reference. With
   `platform.tenancy: multi` each entry names exactly one tenant, and no key
   is repeated in another entry (of another tenant or version), so each
   tenant's keys can be destroyed alone; a tenant's first pseudonym uses
   version 1. Once a vault
   provider exists, `createSecretPseudonymKeys` with a reference per tenant
   and version replaces this, as fundusstack 0013 §6 decides; the
   configuration gains a reference template then. Destroying a tenant's key
   (tenant purge, ADR 0003 §5.3) means removing its entry and its copies.
2. **The journal has a database of its own,** `audit.erasureJournal.url`
   and `ownerUrl`, required: no call is forwarded without its record, and
   the first record of a person checks the journal. The gateway creates the
   schema `mcp_gateway_journal` and its one table at start, under the
   migration advisory lock of that database. The service is not ready until
   it checked that the journal is not the gateway's own database (it must
   not hold the schema `mcp_gateway`); that the application role reaches the
   database and table the migration role migrated; that this role is no
   superuser, has no `BYPASSRLS`, owns no table and may select, insert and
   delete entries; and that the table enables and forces row-level security
   with only its tenant policy. The bundle creates the
   database `mcp_gateway_journal` beside `fundus` and documents that it is
   kept out of the backups of `fundus`.

### 4. The authorisation decision is recorded as decided

`authorizeToolCall` (ADR 0020) returns the decision (`allowed`, `observed`
or `denied`), its reason and the permission it rests on, plus the refusal
when denied; a later step that refuses the call turns it `denied` with its
own reason. The audit writes the decision unchanged, so `observed` calls
are `mcp_gateway.tool_called` with `wouldHaveBeenDenied: true`. The one
exception: an input schema the gateway cannot use is answered with
`-32603`, which is no refusal of ADR 0003 (`invalid_request` is `-32602`),
so that call keeps its decision and ends `failed`.

### 5. Fields left empty for now

- `clientName`: the platform offers no lookup of an application's name
  yet; the record keeps `clientId`.
- `responseBytes`: the upstream client does not report the size it read;
  serialising the result again to count it would cost CPU per call.
- `inputRequests` and `rounds` stay `[]` and `1` until multi-round
  requests are built (ADR 0002 §5).

### 6. Latency

Per forwarded call the audit adds two short transactions: the first with
the pseudonym lookup (the key versions, the subject lock, a read of the
erasure journal in its own database, one indexed read of the mapping; on a
person's first call also an insert) and the record
insert, the second with the conditional update and the outbox insert. The
spike (FUN-47) measured one audit row plus one outbox row at 6–9 ms median
on an overloaded machine; a local run of this path while building it gave
no usable figures (the shared machine was saturated), so FUN-92, on its
dedicated runner, measures the whole path and is the gate. If the two writes
do not fit the target, merging them (no `in_flight` row) or a pseudonym
cache needs an amendment of ADR 0002 §8.1 or ADR 0003 §2.1, not a silent
change. Event delivery stays one outbox message per event until the batch
intake of ADR 0004 §2 exists.

The journal read is the costly part: `assign` of
`@funduslabs/pseudonymization` 0.1 checks the journal on every call, not
only on a person's first, in a transaction of the journal's database while
the call's transaction holds a connection and the subject lock. The
journal pool is as large as the gateway's, connects within 5 s and bounds
every statement to 5 s, so a slow journal fails calls (`-32603`, nothing
forwarded) instead of holding the gateway's database. FUN-92 measures warm
subjects and a saturated journal; checking the journal only when no
mapping row exists, or caching negative answers within the erasure fence,
is a change of the package in fundusstack.

## Consequences

- Every tool call that named a tool of the virtual server has exactly one
  record and one event, and the platform's tenant webhooks receive them.
- Configuration gains the required section `audit` (keys and journal);
  installations provide a second database and a key; the compose bundle
  and the Helm chart create both for evaluation.
- A record whose final write failed or whose replica died is finalised as
  `unknown` by the sweeper within `upstream.maxTimeout` plus
  `audit.sweeper.grace` plus one poll.
- The data isolation contract of `@funduslabs/testing` asks for composite
  keys; `audit_pseudonym_key` of the package is keyed on `tenant_id` alone
  (one row per tenant). It is exempt from the contract's tenant-table checks,
  and a feature checks its forced row-level security instead, until the
  contract accepts a key that is `tenant_id`.
- The client's request size is recorded; arguments, results and the user
  id are not, which the features assert.
- Decisions taken as the more restrictive option and open to revision:
  the journal database is required, not defaulted into the product
  database; a gateway failure before the forward (unusable schema) is
  `failed`, not a refusal; a `401` of the target system after the forward
  is `failed`, not `connection_missing`.

## Alternatives considered

- **One write after the call** (as the ticket first described): one
  transaction less, but an executed call whose write fails or whose replica
  dies leaves no record. ADR 0002 rejected it; this ADR keeps that.
- **The journal in a schema of the product database:** easier to install,
  but a restore of that database would bring back the erased subjects'
  journal state with the mappings it should fence (fundusstack 0013 §5.4).
- **One key per installation, derived per tenant with HKDF:** one secret
  to manage, but a tenant purge could not destroy that tenant's key alone.
- **Waiting for the Vault and Azure Key Vault providers:** keeps
  fundusstack 0013 §6 to the letter, but leaves every call unaudited, and
  the open-source edition must run with PostgreSQL and configuration only.
