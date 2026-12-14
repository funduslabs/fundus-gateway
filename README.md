# Fundus MCP Gateway

> Self-hosted MCP gateway through which security and platform teams approve,
> govern and stop every AI agent access to internal systems, with an audit
> trail the works council can sign off.

**Status:** in development, not released yet. Part of the
[Fundus Stack](https://github.com/funduslabs/fundusstack).

## Documentation

| Guide                                                  | For                                                                                                                   |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| [Operator guide](./docs/operator-guide.md)             | Install with Docker Compose or Helm, configuration, first run, upgrades, backups                                      |
| [SIEM export](./docs/siem-export.md)                   | The audit log into a SIEM as a JSON or OCSF export; changes of state through tenant webhooks                          |
| [Data and pseudonymisation](./docs/data-protection.md) | What is stored, the pseudonym, four-eyes re-identification, deletion: for works councils and data protection officers |
| [User guide](./docs/user-guide.md)                     | Catalog, connecting Claude, Cursor and VS Code, My connections, blocked calls                                         |
| [Gateway API](./docs/api.md)                           | Resources, paths and permissions of the API                                                                           |

## Problem

Employees connect Claude, Copilot, Cursor or their own agents via MCP to
Jira, Confluence, SAP or databases, often with personal tokens, locally, and
without IT security knowing. Security cannot see or stop these accesses, and
a central gateway that logs every call per person needs the works council's
consent.

**Promise:** every tool call of an agent is tied to a person and a client,
governed by a permission and logged pseudonymously, and any server, tool or
person can be stopped immediately.

## Who uses it

- **CISO and IT security:** see which agents access which systems, and stop them.
- **Platform team:** offer approved MCP servers centrally, without personal tokens.
- **Compliance and internal audit:** export the audit log.
- **Works council and data protection:** pseudonymised audit by default,
  re-identification only with four-eyes approval.
- **Business users:** find a tool in the catalog and connect their client in one click.

## Compliance drivers

DORA (Art. 9 access control, Art. 28 register of ICT third-party providers),
NIS2 Art. 21 (supply chain, access control), ISO/IEC 27001:2022 Annex A
(5.15–5.18, 8.15, 8.16), GDPR Art. 30 and 32, German Works Constitution Act
§87(1) No. 6, EU AI Act Art. 26 (deployer logs).

## Design principles

- Default-deny; every call has a person, a client and a permission.
- Pseudonymous by default; re-identification needs a second person.
- Nothing changes silently: a changed tool or prompt definition is withheld until it is re-approved.
- Integrate instead of replace (vaults, SIEMs, vendor MCP servers).
- Simple UI and an API for the same objects; observe before enforcing.
- Open standards: MCP, OAuth 2.1, OpenTelemetry, OCSF.
- No model lock-in: any MCP client and any model.

## Scope of the open-source edition

First release, the MVP of the product:

- Gateway for MCP 2026-07-28 over Streamable HTTP (remote servers) that
  serves tools: `server/discover`, `tools/list` and `tools/call`; virtual
  servers that bundle tools from several servers, filtered discovery
- Catalog with an approval process and templates for vendor MCP servers
  (Microsoft 365, Jira, Confluence, ServiceNow)
- Permissions per tool for users, teams and service accounts, checked on
  every call without a cache; observe mode per server; kill switch for a
  server, a tool or a person
- Sign-in for people and MCP clients through the platform: email code or
  OIDC single sign-on; "Connect" in Claude, Cursor or VS Code opens the
  platform login in the browser (OAuth with PKCE); automation uses service
  accounts
- Credentials: OAuth per person to the target system with "My connections"
  and revocation; other secrets stored encrypted
- Supply-chain controls: tool definitions pinned by hash, re-approval on change
- Audit log of every call, pseudonymised by default, four-eyes
  re-identification, export as JSON and OCSF for a SIEM; changes of state
  as events through the platform's webhooks
- Console with an overview page: what was blocked, which clients use which
  systems, what waits for a decision, what is stopped
- Self-hosted: container image, PostgreSQL, Docker Compose and a Helm chart
  for Kubernetes, several replicas

Prepared, but later: prompts, resources, sampling and completion. Their
permissions, the pinning of prompt definitions, their events, audit fields,
API and console exist, but the MCP endpoint does not serve them yet; their
methods answer `-32601` (method not found). The retention of audit records
comes later too.

**Built so far** ([known limitations](./docs/operator-guide.md#12-known-limitations)):

- Built: the MCP endpoint for tools (`server/discover`, `tools/list`,
  `tools/call`), virtual servers, the catalog and its templates, approval
  and definition pinning, tool permissions, observe mode, kill switches,
  client setup and sign-in, credentials (secret references, Vault and
  Azure Key Vault, OAuth per person with My connections), the audit log
  with its API, JSON and OCSF export and four-eyes re-identification,
  events of changes of state through the platform's webhooks, the compose
  bundle and the Helm chart.
- Pending: erasing a deleted user's pseudonym; the retention of audit
  records; the console's audit page. The images and charts are not
  published yet.

**Out of scope:** chat client, agent framework, general integration
platform, hosting stdio servers, model access (LLM gateway).

The open-source edition runs standalone. Fundus Cloud adds references to
secrets in a customer's Vault or OpenBao, servers in an internal network
through the Connector, and later a tamper-evident audit trail, compliance
reports, token exchange (RFC 8693) for internal APIs and ID-JAG.

## In the Fundus Stack

The gateway is a product of the Fundus platform (ADR G-0011): the platform
provides login, users, teams, tokens, authorisation (SpiceDB) and
navigation, and it is the single entry point for every request, MCP clients
included.

Uses the shared building blocks from `fundusstack` as published packages
(ADR G-0005): `@funduslabs/core`, `manifest`, `config`, `server`, `authz`,
`events-server`, `ui`, `module-sdk`, `secrets`, `approvals` and
`pseudonymization`. Until the move to the public npm registry, packages use
the scope `@funduslabs` and come from GitHub Packages (ADR G-0015). Anything the gateway
needs that is useful beyond MCP is built as a shared package in
`fundusstack` and consumed here.

**Contracts** (`@funduslabs/mcp-gateway-contracts`, which extensions depend on
instead of the apps): the manifest served at `/fundus-manifest.json`
(id `mcp-gateway`, OAuth resources `/mcp/{virtualServer}`), the tenant-wide
permissions and the SpiceDB schema fragment of
ADR 0001, the
event prefix `mcp_gateway`, source `fundus-mcp-gateway` and the event
catalogue with a zod schema per event type, the `createId` prefixes of every
record, and the plugin slots the console offers
(`mcp-gateway.server_detail.tabs`). See its
[README](./packages/mcp-gateway-contracts/README.md).

**Emits events** (`FundusEvent` types; one per state change, schemas and
audiences in the contracts package). A call changes nothing, so it is no
event: it goes only to the audit log.

- Gateway: `mcp_gateway.gateway_provisioned`
- Servers: `mcp_gateway.server_registered`, `mcp_gateway.server_updated`, `mcp_gateway.server_credentials_changed`,
  `mcp_gateway.server_removed`, `mcp_gateway.server_approved`, `mcp_gateway.server_rejected`, `mcp_gateway.server_blocked`,
  `mcp_gateway.server_unblocked`, `mcp_gateway.server_observe_mode_changed`
- Tools and prompts: `mcp_gateway.tool_definition_changed`, `mcp_gateway.tool_approved`, `mcp_gateway.tool_rejected`,
  `mcp_gateway.prompt_definition_changed`, `mcp_gateway.prompt_approved`, `mcp_gateway.prompt_rejected`
- Virtual servers: `mcp_gateway.virtual_server_created`, `mcp_gateway.virtual_server_updated`, `mcp_gateway.virtual_server_deleted`
- Access: `mcp_gateway.permission_granted`, `mcp_gateway.permission_revoked`, `mcp_gateway.kill_switch_triggered`,
  `mcp_gateway.kill_switch_released`
- Connections (pseudonymised): `mcp_gateway.connection_created`, `mcp_gateway.connection_revoked`
- Audit: `mcp_gateway.audit_records_exported`, `mcp_gateway.audit_records_expired`, `mcp_gateway.tenant_data_purged`
- Platform lifecycle: `mcp_gateway.person_erased`, `mcp_gateway.background_work_paused`, `mcp_gateway.background_work_resumed`
- Re-identification: `mcp_gateway.reidentification_requested`, `mcp_gateway.reidentification_approved`,
  `mcp_gateway.reidentification_rejected`, `mcp_gateway.reidentification_closed`, `mcp_gateway.pseudonym_reidentified`

## Architecture

| Path                               | What                                                                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/module-mcp-gateway`          | Console: overview, catalog, servers, approvals, virtual servers, access, kill switches, audit, my connections (Module Federation remote) |
| `apps/service-mcp-gateway`         | API and MCP proxy in one service, shipped together with the module as one image                                                          |
| `packages/mcp-gateway-contracts`   | `@funduslabs/mcp-gateway-contracts`: manifest, events, ID prefixes, SpiceDB fragment, slots                                              |
| `packages/mcp-gateway-sdk`         | `@funduslabs/mcp-gateway-sdk`, API client                                                                                                |
| `packages/mcp-gateway-upstream`    | Internal: client for upstream MCP servers and the stub MCP server for tests (ADR 0005)                                                   |
| `deploy/`                          | Open-source bundle: the platform image and two gateway replicas ([README](./deploy/README.md))                                           |
| `deploy/charts/fundus-mcp-gateway` | Helm chart on top of `fundus-platform` ([README](./deploy/charts/fundus-mcp-gateway/README.md))                                          |
| `deploy/e2e`                       | End-to-end sign-in of an MCP client against the bundle (ADR 0021) and the benchmark of the call path (ADR 0024)                          |
| `bench/proxy-latency`              | Report and results of the latency spike FUN-47 (its harness was replaced by the benchmark)                                               |

The console is a remote of the platform host: the platform loads it below
`/mcp-gateway` for users with `mcp_gateway.use` and draws its navigation
from the manifest; the service image serves its files
([module-mcp-gateway](./apps/module-mcp-gateway/README.md)).

MCP traffic reaches the gateway through the platform proxy: the client
sends its personal access token to the tenant origin, the platform
authenticates it and forwards the request with its short-lived JWT. Every
`tools/call` is checked in SpiceDB, without a cache, and every list is
filtered the same way; prompt, resource and sampling requests will be
checked alike once the endpoint serves them (access model: ADR 0001).
Each audited call's final state is committed in one transaction, without an event;
what the record holds, how it is pseudonymised, re-identified and deleted is
ADR 0003,
how a call writes it (an `in_flight` record before the forward, keys and the
erasure journal of the pseudonymisation) is
ADR 0022, and the four-eyes
re-identification (request, approval by a second person, one reveal to the
requester, closing by a sweeper) is
ADR 0027.
The audit API filters the log, explains each decision ("why was this
blocked?") and exports it as JSON lines or OCSF 1.10.0 API Activity events,
pseudonyms kept
(ADR 0030); the console's
audit explorer, its export and the re-identification screens build on it
(`apps/module-mcp-gateway/README.md`, "Audit").
The platform's `user.deleted`, `user.deactivated` and `license.*` arrive as
signed webhooks: a deleted person is erased (grants, kill switches,
connections, pseudonym), an expired license pauses background work, and
`license.data_purge_due` purges the tenant
(ADR 0032).
The MCP endpoint, names, pinning, upstream address checks, limits and error
mapping are set by ADR 0002;
the upstream client and its address guard by
ADR 0005.
Performance target for 1.0: under 20 ms p95 and 50 ms p99 added latency at
500 calls/s per instance, scaling horizontally, checked by a benchmark in CI
that includes every call's audit record (ADR 0024,
[deploy/README.md](./deploy/README.md#benchmark)). The spike FUN-47
([report](./bench/proxy-latency/REPORT.md)) found what the target needs:
batched event delivery, SpiceDB on its own PostgreSQL and platform capacity
of about 5 ms CPU per checked call
(ADR 0004).
The service is code first on Nitro file routing (ADR G-0013) and accepts
only the platform's product JWT; its layout, configuration and tests:
[apps/service-mcp-gateway](./apps/service-mcp-gateway/README.md).
API resources, paths and permissions per operation: [docs/api.md](./docs/api.md).
Architecture decisions are recorded in the internal `workspace` repository.

The service and the console ship as one image,
`ghcr.io/funduslabs/fundus-mcp-gateway` (`apps/service-mcp-gateway/Dockerfile`);
[`deploy/`](./deploy/README.md) runs it with the platform, PostgreSQL,
SpiceDB, Valkey and Mailpit
(ADR 0007).

## Development

Requires Node.js 24 (see `.nvmrc`), pnpm 10, [mise](https://mise.jdx.dev) and Docker.

The `@funduslabs/*` packages come from the private GitHub Packages registry
(`.npmrc` maps the scope, ADR G-0015). Add a classic personal access token
with `read:packages` once to your user-level `~/.npmrc`, never to the
repository:

```ini
//npm.pkg.github.com/:_authToken=<token>
```

```bash
mise install      # the command-line tools of mise.toml
pnpm install
pnpm check:push   # every check that needs no service tests (pre-push hook)
pnpm check        # check:push, then the Cucumber features of the service
pnpm check:commits <base> <head>   # checks every commit after the base
```

For a change across repositories, `pnpm link ../fundusstack/packages/<name>`
uses a local build of a stack package; commit only published versions.

### Releases

Published packages (`@funduslabs/mcp-gateway-contracts`,
`@funduslabs/mcp-gateway-sdk`) are released like
the ones of `fundusstack`: every change adds a changeset (`pnpm changeset`).
On every push to `main`, `.github/workflows/release.yml` runs the CI checks,
publishes every package whose version is not in the registry yet
(`pnpm release`) and opens or updates the "Version packages" pull request.
Merging it publishes the new versions, and a new version of
`@funduslabs/service-mcp-gateway` (private, versioned by Changesets too)
publishes the image `ghcr.io/funduslabs/fundus-mcp-gateway`. A change to
the service or the console adds a changeset for
`@funduslabs/service-mcp-gateway`, and a change to the console one for
`@funduslabs/mcp-gateway-contracts` too, whose version names the module's
URL (ADR 0007). CI reads the `fundusstack` packages
with the repository secret `PACKAGES_READ_TOKEN`; publishing uses
`GITHUB_TOKEN`.

## License

[Apache-2.0](./LICENSE)
