# 0006: Data layer, tenant isolation and outbox of the service

- Status: accepted
- Date: 2026-12-02
- Builds on: [G-0011](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0011-reference-architecture.md) §2.4–2.5, §7.4, §8.2, §12,
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §5.3, §6.5,
  [G-0013](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0013-code-first-services.md) §3.8, §6,
  [ADR 0001](./0001-access-model-and-spicedb-schema.md) §2

## Context

Every feature of the gateway writes tenant data, emits a `FundusEvent` and
often changes relationships in SpiceDB. G-0011 leaves the data layer to
each product (there is no shared database package) and fixes the rules it
must follow. FUN-65 builds it before the first resource (FUN-68), so the
rules are in place once and every later module only adds tables. Two
questions were open: how a module's tables are kept from other modules, and
which state change proves the outbox before any resource exists.

## Decision

1. **Two database roles.** `database.url` is the application role the
   service serves with: no superuser, no `BYPASSRLS`, owner of nothing.
   `database.ownerUrl` is the migration role, which creates the schema
   `mcp_gateway`, owns its tables and is used for nothing else. At start the
   service refuses an application role that is or belongs to a superuser or
   a `BYPASSRLS` role, owns or belongs to the owner of a table, or cannot
   reach the migrated outbox (`url` and `ownerUrl` on different databases).
   Until that check passed, `/health/ready` fails and every operation that
   touches data answers `503` `database_unavailable`.
2. **Migrations** are Drizzle Kit SQL files in
   `apps/service-mcp-gateway/migrations/`, generated from the `tables/`
   folders (`pnpm db:generate`) and edited by hand only to add `FORCE ROW
   LEVEL SECURITY` and `IF NOT EXISTS` for the schema. They run at start,
   forward only, under a PostgreSQL advisory lock, so replicas that start
   together apply each migration once; afterwards the application role is
   granted rows of every table by name, never the migration records, in one
   transaction. A start step that
   fails (PostgreSQL not up yet) is retried with growing pauses while the
   service answers and reports not ready.
3. **Tenant tables.** Every table has `tenant_id`, a primary key that starts
   with it (`(tenant_id, id)`), foreign keys that join on it, row-level
   security with `FORCE` and the policy `tenant_isolation`
   (`tenant_id = current_setting('app.tenant_id', true)`). The only other
   policy is the outbox dispatcher's switch (`app.outbox_dispatcher`) on
   `outbox_message`.
4. **Tenant transactions.** `withTenantTransaction(context, work)` takes the
   tenant from the caller of the verified product JWT only and sets
   `app.tenant_id` with `SET LOCAL` semantics. Background work whose tenant
   comes from a row the gateway wrote (storing a ZedToken of an outbox
   message) uses `withBackgroundTenantTransaction`; nothing takes a tenant
   from a request body, path or query.
5. **Repositories** are the only code that touches tables; they get a
   `TenantTransaction` and add the `tenant_id` filter to every statement
   although row-level security would hold without it.
6. **Modules own their tables** (G-0011 §2.4): tables live in
   `src/modules/<module>/tables/` and are named `<module>_<entity>`
   (`gateway_tenant`); the outbox (`outbox_message`) belongs to no module.
   An oxlint rule (`no-restricted-imports`) refuses imports of another
   module's `tables/` or `repositories/`; the contract feature
   `moduleBoundaries` of `@funduslabs/testing` additionally refuses any
   import of another module's files but its `index.ts` and any mention of
   another module's table names.
7. **Outbox.** `defineOutbox` of `@funduslabs/events-server` on
   `mcp_gateway.outbox_message`, `source: fundus-mcp-gateway`, the audience
   of the contracts' event catalogue, one event target: the platform
   (`POST /events` with the product credential of the event's tenant,
   G-0012 §5.3). Relationship changes go to `/authz/relationships`. A state
   change queues its event and relationship changes in its own tenant
   transaction, so a rolled-back change sends nothing. After the commit the
   service applies the queued relationship changes right away
   (`applyQueuedRelationships`); what fails stays for the dispatcher, which
   every replica runs. The ZedToken of an applied change is stored with its
   resource by the module that owns the resource's SpiceDB type
   (`src/zedTokenStores.ts`), never shown to clients (G-0012 §6.5).
8. **The first state change is provisioning the tenant's gateway**
   (`POST /v1/gateway`, permission `mcp_gateway.manage_servers` checked with
   full consistency, event
   `mcp_gateway.gateway_provisioned`). The module `gateway` keeps one row
   per tenant whose id is the tenant id and writes the SpiceDB object
   `mcp_gateway/gateway:<tenantId>#tenant@tenant:<tenantId>` that ADR 0001
   §2 needs for servers (`server#gateway`) and the person kill switch. It is
   a real resource the console and FUN-68 build on, not a test hook: G-0013
   allows no test-only code, and the outbox can only be shown working
   through an operation. Provisioning again is a `409`; its transaction
   queues the event and the relationship write before the insert fails, so
   the feature shows that nothing of a rolled-back transaction reaches the
   platform.

## Consequences

- Every later module adds a `tables/` folder, a migration and features; it
  gets tenant isolation, the outbox and the contract checks without code of
  its own.
- Operators create both roles; the open-source bundle and Helm chart must
  pass `ownerUrl` besides `url`.
- Registering a server (FUN-68) needs the gateway object. Whether it calls
  `provisionGateway` implicitly or requires the explicit call first is
  FUN-68's decision; this ADR only provides the operation. The restrictive
  choice here is that provisioning needs `manage_servers`, the permission
  that registers servers.
- The event catalogue gains `mcp_gateway.gateway_provisioned` (a minor
  change of `@funduslabs/mcp-gateway-contracts`).

## Alternatives considered

- **Lazy provisioning on the first request of a tenant.** No extra
  operation, but a read (`GET /v1/me`) would change state and emit events,
  and every request would pay a lookup. Rejected.
- **Touching the gateway object with every server registration only.**
  Leaves FUN-65 without a state change to prove the outbox and spreads the
  gateway object's lifecycle over modules. Can still be added in FUN-68 on
  top of this ADR.
- **One database role.** Simpler to operate, but the owner of a table
  bypasses row-level security unless it is forced and could drop it;
  G-0011 §7.4.3 rules it out.
- **Drizzle `push` or migrations by an operator job.** `push` is not
  forward-only and reviewable; a separate job adds a deployment step the
  open-source edition should not need (G-0011 §10).
