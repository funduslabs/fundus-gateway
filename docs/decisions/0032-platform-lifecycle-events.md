# 0032: Platform lifecycle events: deleted people, expired licenses and the tenant purge

- Status: accepted
- Date: 2026-12-03
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §8.3,
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §8, §12.5, §12.6,
  [fundusstack 0013](https://github.com/funduslabs/fundusstack/blob/main/docs/decisions/0013-pseudonymization-and-the-pseudonymous-actor.md) §5,
  [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §5,
  [ADR 0023](./0023-kill-switch.md), [ADR 0025](./0025-oauth-per-person-connections.md),
  [ADR 0027](./0027-reidentification-workflow.md) §3, [ADR 0028](./0028-my-connections.md)
- Amends: [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §5.1 (the order of the two erasure steps, section 2)

## Context

The platform pseudonymises a deleted user and emits `user.deleted`; when a
license expires it emits `license.expired`, and once the data retention
after the expiry has passed, `license.data_purge_due` (G-0012 §8, §12.6).
Since FUN-37 it delivers these events to the subscribers each product
lists in its configuration (`platform.products[].webhooks`): signed
Standard Webhooks to the product's origin, at least once, with the event id
as `webhook-id`. A product receives the events of tenants that hold its
license, and `license.*` of its own license only.

The gateway keeps per-person data: grants and kill switches naming the
user, connections with refresh tokens, and the pseudonym mapping that
links audit records to the person. ADR 0003 §5 fixes what erasure and the
purge mean for the audit log; this ADR fixes how the gateway receives the
events and what each one does to the rest.

## Decision

### 1. The receiver

- `POST /webhooks/platform` at the service address (`receivePlatformEvent`),
  not under `/v1` and not through the platform proxy: the platform posts
  to the product's origin directly. The signing secret is
  `platform.webhookSecret` (`whsec_…`, a secret reference), the same value
  as the platform's `products[].webhooks[].secret`. Without it every
  delivery is refused, so an installation that does not configure it
  handles none of these events; the bundle configures both sides.
- The Standard Webhooks signature (`@funduslabs/events-server`'s
  `verifyWebhookSignature`, five minutes of tolerance) is checked before
  the body is parsed: `401` otherwise. A signed body must be a `FundusEvent`
  of `source: fundus-platform` whose `id` is `webhook-id` (`400`). Bodies
  are at most 64 KiB.
- **Tenant.** The tenant is the event's. Before acting, the gateway reads
  the tenant's license of the gateway from the platform with its product
  credential for that tenant (`GET /organization/licenses?filter[product]=mcp-gateway`).
  A tenant without one (the credential is refused with `invalid_target`, or
  no license is listed) is ignored: nothing is written for it.
- **Idempotency.** `lifecycle_delivery` records each handled delivery by
  tenant and `webhook-id`, in the transaction of its effect, under an
  advisory lock of the delivery, so a redelivery, also one arriving at the
  same time on another replica, is accepted (`204`) and changes nothing.
  Records are kept 30 days, far beyond the platform's retries.
- Handled types: `user.deleted`, `user.deactivated`, and `license.*` whose
  `data.productId` is the gateway's. Every other type is accepted and
  ignored, so a subscription with wildcards does no harm. A failure
  answers `5xx`, and the platform delivers again.

### 2. `user.deleted`: erase the person

First, in a transaction of its own, the pseudonym is found with `assign` of
`@funduslabs/pseudonymization` under its subject lock: the package offers
no lookup by user id. For a user who never had a pseudonym, `assign` writes
a mapping row that step 6 deletes. When `assign` refuses because the person
was erased before (a redelivery after a commit that failed late), there is
no pseudonym left to find. Then one transaction of the event's tenant takes
its locks in the order a reveal (mapping row, then subject lock, ADR 0027
§3; the reveal now locks the mapping row before `reidentify`) and a
person's own revocation (connection, then subject lock) take them, and
locks every grant and kill switch row before it queues the first
relationship change (the outbox's relationship lock comes after the row in
a revocation or release too), so none of them can deadlock with the
erasure:

1. The pseudonym's mapping row is locked `FOR UPDATE`, then its open
   re-identifications are closed as `subject_erased`, each with
   `mcp_gateway.reidentification_closed`.
2. The person's connections are revoked (step 5 below describes how).
3. The person's grants are revoked as by `revokePermission`, with the
   gateway as actor: each becomes `revoking` with
   `mcp_gateway.permission_revoked`, the deletion of its relationship is
   queued in the outbox, and the grant is deleted when SpiceDB confirmed it.
4. Every kill switch naming the person is deleted. One still active emits
   `mcp_gateway.kill_switch_released` with the gateway as actor; the
   deletion of the `blocked` relationships of each one not yet confirmed
   released is queued. Deleting rather than marking them released keeps
   the API's `releasedBy` a person or an agent and leaves the gateway no
   record of the deleted user; the events stay with their subscribers.
5. How the connections are revoked, as in "My connections" (ADR 0028):
   at the target where it offers revocation, then the tokens are deleted,
   with `mcp_gateway.connection_revoked` per connection. Its actor is the
   gateway, not the person's pseudonym: a pseudonymous event at the moment
   of the platform's `user.deleted` would pair the pseudonym with the
   deleted user. Authorizations the person started and did not complete
   are deleted.
6. `forget` takes the subject lock, writes the erasure journal entry and
   deletes the mapping row.
7. `mcp_gateway.person_erased` records the erasure with four counts
   (grants, kill switches, connections, re-identifications) and nothing
   that names the person or the pseudonym; the delivery is recorded.

After the commit the queued relationship deletions are applied at once;
what fails stays with the outbox dispatcher. The platform has already
ended the person's sessions and tokens, so no request of theirs reaches the
gateway meanwhile.

This amends the order of ADR 0003 §5.1: the journal entry is written last
(the package's `forget` journals and deletes in one call), so a failure
before it leaves nothing behind and the redelivery starts over. Only a
commit that fails after the journal entry leaves the mapping row: the
redelivery deletes it, but cannot find the pseudonym to close its open
re-identifications; those can never be revealed (the reveal checks the
journal) and the sweeper closes them at their deadline. A lookup by user
id in `@funduslabs/pseudonymization` would close that gap and is a
`fundusstack` follow-up.

Audit records and past events keep the pseudonym (ADR 0003 §5.1). Records
the deleted person created as an administrator (servers they registered,
grants they gave, kill switches they triggered on others, approvals) keep
their user id: administrative actions are named (fundusstack 0013 §3),
and the platform pseudonymised the user's own record.

### 3. `user.deactivated`: revoke the connections

**Decision of the open question of FUN-89, the more restrictive option,
open to revision:** a deactivated person's connections are revoked as in
section 2, step 5. Their grants, kill switches and pseudonym stay. The
platform already refuses the person's requests and revoked their tokens
and sessions, but a refresh token at a target system outlives that, and
the gateway is the only place that holds it. A reactivated person keeps
their access and connects again.

### 4. `license.*`: the tenant's background work follows the license

For every `license.*` event of the gateway's license except
`license.data_purge_due`, the gateway reads the license as the platform
reports it now, so the events may arrive in any order. The events of a
tenant are handled one at a time (an advisory lock of the tenant), each
reading the license under that lock, so the last reading is the one
written. A new definition check takes that lock shared and is paused when
the tenant's other checks are, so it is inserted wholly before or after a
change. (A tenant without any check that registers its first server while
its license gives no access is not paused; the platform refuses such
requests.) Without access
(`expired`, `suspended`, or anything but `trial`, `active` and a
`cancelled` license before its end), the tenant's definition checks pause:
`servers_definition_check.paused`, which the definition checker skips.
With access again they resume and are due at once. The change emits
`mcp_gateway.background_work_paused` or `…_resumed`, once per change
(`lifecycle_license` keeps the last known access).

That is the only background work per tenant: tokens of connections are
renewed when a call needs them, and dynamic Vault secrets live as long as
one upstream request (ADR 0029). The audit and re-identification sweepers
keep running, since retention keeps running (ADR 0003 §5.2). Nothing is
deleted, and the platform refuses the tenant's requests while the license
gives no access (G-0012 §12.5).

### 5. `license.data_purge_due`: the tenant purge

As ADR 0003 §5.3 decides, the gateway purges only when the license the
event names still gives no access and the platform reports the event's
`dataRetainedUntil`, which has passed; otherwise the delivery is recorded
and nothing happens. A license that reports no `dataRetainedUntil` is not
purged.

1. **Start**, one transaction: the tenant writers' advisory lock is taken
   exclusive, which every request transaction of the tenant (and every
   platform event other than the purge) holds shared, so the purge waits
   until each one admitted before it has ended. Then the purge record
   `tenant_purge` is written and `purgeTenant` of
   `@funduslabs/pseudonymization` fences the tenant's pseudonymisation and
   deletes its mapping. From the commit on, every request transaction of
   the tenant takes the shared lock and reads the purge record in the same
   round trip that sets its tenant and fails with `503` `tenant_purging`,
   so nothing writes new tenant data. Platform events of the tenant and
   background transactions (sweepers, definition checks, ZedToken stores)
   are refused the same way: events are delivered again after the purge,
   background jobs fail and are retried or go with their rows. Audit
   exports read in a snapshot without the lock and write their event in a
   request transaction, which is refused.
   The start and the end of a purge take a purge lock of the tenant first,
   so a delivery decides whether to start, take over or skip only after the
   one finishing it committed its receipt.
   The purge record holds a lease (two minutes, from the wall clock) of the
   delivery that runs the purge; every later step renews it and stops (`503`) when another
   delivery took it over, so two deliveries never purge side by side. A
   delivery that finds the lease held answers `503` and is delivered again.
2. **Rows**, each module through its own `purge…Rows` of its `index.ts`, in
   batches of 500 rows in a transaction each, dependents first:
   re-identifications, approvals, audit records, connections (each revoked
   at its target first), grants, kill switches, virtual servers, servers,
   the gateway, the lifecycle records. No event per row.
3. **End**, one transaction: the deletion of the tenant's relationships of
   every type of the gateway's namespace (`tool`, `prompt`, `server`,
   `gateway`) is queued by filter, `finishTenantPurge` deletes the erasure
   journal and the key versions row, `mcp_gateway.tenant_data_purged` is
   emitted with `dataRetainedUntil`, the purge record is removed and the
   delivery recorded.

Each step is idempotent. A crash leaves the purge record, and the
platform's next delivery after the lease continues it whatever the license
says then. A purge whose deliveries the platform has given up on stays
started, with the tenant refused, until the platform delivers the event
again; a worker that resumes started purges on its own is a follow-up.
A renewal racing with a due purge has no claim to the data (ADR 0003 §5.3).
Outbox messages of the tenant not yet delivered stay and are delivered or
dead-lettered as usual, as ADR 0003 §5.3 says. Usage events in them carry
pseudonyms only; administrative events (a grant's `subjectId`) and queued
relationship changes may name a user, as those events do anywhere
(ADR 0003 §2.3). Delivered messages follow the dispatcher's retention.

The pseudonym keys are configuration (`audit.pseudonymKeys`), not the
gateway's to destroy: the gateway logs that the tenant's keys can be
removed, and the documentation tells operators to remove them. Without a
mapping or a journal entry, the key decrypts only backups, whose retention
bounds that (fundusstack 0013 §5.4). Server credentials are references to
the installation's vaults, not material of the tenant; `Idempotency-Key`
records in Valkey expire on their own.

## Consequences

- New tables `lifecycle_delivery`, `lifecycle_license` and `tenant_purge`;
  `servers_definition_check` gains `paused`.
- New event types in `mcp-gateway-contracts`: `mcp_gateway.person_erased`,
  `mcp_gateway.background_work_paused`, `mcp_gateway.background_work_resumed`
  (actor: the gateway). `tenant_data_purged` (ADR 0003) is emitted now.
- New configuration `platform.webhookSecret`; the bundle subscribes the
  gateway to `user.deleted`, `user.deactivated` and `license.*`. The Helm
  chart does not set it yet (follow-up).
- Every request transaction takes the tenant writers' shared lock and reads
  the purge record together with setting its tenant: two more statements,
  no further round trip.
- The fake platform of `@funduslabs/testing` reports `expiredAt` and
  `dataRetainedUntil` of an expired license (0.4.0), so the features prove
  the purge check; the features sign the deliveries as the platform does,
  and the contract feature `webhooks` runs against the receiver.
- Known gaps, follow-ups: an OAuth callback whose token exchange is in
  flight while the person is deactivated or deleted can still save the
  new connection (the platform ends the person's sessions at the same
  time, so the window is that one exchange); a worker that resumes started
  purges without a new delivery; the key destruction stays with the
  operator.
- Decisions taken as the more restrictive option, open to revision:
  `user.deactivated` revokes connections (section 3); a deleted person's
  kill switches are deleted, not kept as released (section 2.4); a license
  without `dataRetainedUntil` is never purged (section 5); no secret, no
  handling (section 1).

## Alternatives considered

- **Polling the platform for deleted users and licenses:** no signature
  to configure, but late and costly per tenant; the platform delivers.
- **Receiving through the platform proxy under `/v1`:** a product JWT
  instead of a signature, but the platform delivers to the product's origin,
  and the proxy refuses tenants without license access, exactly those of
  `license.*`.
- **Keeping a deleted person's kill switches as `released` by the
  gateway:** keeps the history in the API, but needs a `system` principal
  in `releasedBy` and keeps the deleted user's id.
- **The person's pseudonym as actor of their connections' revocation:**
  consistent with ADR 0003 §2.4, but it would pair the pseudonym with the
  platform's `user.deleted` of the same moment.
- **Deleting the tenant's rows by a generic loop over the schema:** fewer
  functions, but the lifecycle module would reach into every module's
  tables; each module purges its own.
