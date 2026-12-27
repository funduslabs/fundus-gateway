# Fundus MCP Gateway

> Self-hosted MCP gateway through which security and platform teams approve,
> govern and stop every AI agent access to internal systems, with an audit
> trail the works council can sign off.

**Status:** in development, not released yet. Part of the
[Fundus Stack](https://github.com/funduslabs/fundus-stack).

## Documentation

| Guide                                                   | For                                                                                                                   |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [Operator guide](./.docs/operator-guide.md)             | Install with Docker Compose or Helm, configuration, first run, upgrades, backups                                      |
| [SIEM export](./.docs/siem-export.md)                   | The audit log into a SIEM as a JSON or OCSF export; changes of state through tenant webhooks                          |
| [Data and pseudonymisation](./.docs/data-protection.md) | What is stored, the pseudonym, four-eyes re-identification, deletion: for works councils and data protection officers |
| [User guide](./.docs/user-guide.md)                     | Catalog, connecting Claude, Cursor and VS Code, My connections, blocked calls                                         |
| [Gateway API](./.docs/api.md)                           | Resources, paths and permissions of the API                                                                           |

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
- Suspicious tool descriptions wait for a person, who gives a reason to approve them anyway.
- Integrate instead of replace (vaults, SIEMs, vendor MCP servers).
- Simple UI and an API for the same objects; observe before enforcing.
- Open standards: MCP, OAuth 2.1, OpenTelemetry, OCSF.
- No model lock-in: any MCP client and any model.

## Scope of the open-source edition

First release:

- Gateway for MCP 2026-07-28 over Streamable HTTP (remote servers) that serves tools: `server/discover`,
  `tools/list` and `tools/call`; virtual servers that bundle tools of several servers; a person sees only
  what they may use; upstream servers may speak 2026-07-28 or, after an `initialize`, 2025-03-26
  to 2025-11-25
- Catalog with an approval process and templates for vendor MCP servers (Microsoft 365, Jira, Confluence,
  ServiceNow)
- Permissions per tool, checked on every call without a cache; observe mode per server; kill switch for a
  server, a tool or a person
- Sign-in for people and MCP clients through the platform: email code or OIDC single sign-on, OAuth with
  PKCE for clients; automation uses service accounts
- Credentials: OAuth per person to the target system, with "My connections" and revocation; shared credentials
  as secrets of the platform (`secret://…`), of which the gateway stores only the reference
- Tool definitions pinned by hash, with re-approval on change, and checked inside the gateway for hidden
  instructions to the AI before every approval
- An optional second person for server approvals, per organisation: nobody approves their own server, and every
  change of the rule is recorded
- Audit log of every call, pseudonymised by default (people by pseudonym, MCP clients by a label such as
  "Client 2"), re-identification by two people, export as JSON and OCSF; changes of state as events through
  the platform's webhooks
- Console with an overview of what was blocked, which clients use which systems, what waits for a decision
  and what is stopped
- Self-hosted: PostgreSQL, Docker Compose and a Helm chart, several replicas

Prepared, but later: prompts, resources, sampling and completion. Their permissions, the pinning of prompt
definitions, their events, audit fields, API and console exist, but the MCP endpoint does not serve them yet;
their methods answer `-32601` (method not found). Retention of audit records comes later too.

**Built so far** ([known limitations](./.docs/operator-guide.md#12-known-limitations)):

- Built: the MCP endpoint for tools (`server/discover`, `tools/list`,
  `tools/call`), virtual servers, the catalog and its templates, approval
  and definition pinning, tool permissions, observe mode, kill switches,
  client setup and sign-in, credentials (secrets of the platform, OAuth per
  person with My connections), the audit log
  with its API, JSON and OCSF export and four-eyes re-identification,
  events of changes of state through the platform's webhooks, the compose
  bundle and the Helm chart.
- Pending: erasing a deleted user's pseudonym; the retention of audit
  records; the console's audit page. The images and charts are not
  published yet.

**Out of scope:** chat client, agent framework, general integration platform, hosting stdio servers, model
access (LLM gateway).

## Events

One event per change of state, in the plain envelope of the platform's webhooks and realtime channel (`id`, `type`,
`tenantId`, `occurredAt`, `actor`, `data`, `audience`); their schemas and audiences are in the contracts package. A call
changes nothing, so it is no event: it goes only to the audit log. fundus-platform 0.2 receives each under its earlier
type, `mcp_gateway.server_registered` for `mcp-gateway.server.registered`.

- Gateway: `mcp-gateway.gateway.provisioned`
- Settings: `mcp-gateway.settings.changed`
- Servers: `mcp-gateway.server.registered`, `mcp-gateway.server.updated`, `mcp-gateway.server.credentials_changed`,
  `mcp-gateway.server.removed`, `mcp-gateway.server.approved`, `mcp-gateway.server.rejected`, `mcp-gateway.server.blocked`,
  `mcp-gateway.server.unblocked`, `mcp-gateway.server.observe_mode_changed`
- Tools and prompts: `mcp-gateway.tool.definition_changed`, `mcp-gateway.tool.approved`, `mcp-gateway.tool.rejected`,
  `mcp-gateway.prompt.definition_changed`, `mcp-gateway.prompt.approved`, `mcp-gateway.prompt.rejected`
- Virtual servers: `mcp-gateway.virtual_server.created`, `mcp-gateway.virtual_server.updated`, `mcp-gateway.virtual_server.deleted`
- Access: `mcp-gateway.permission.granted`, `mcp-gateway.permission.revoked`, `mcp-gateway.kill_switch.triggered`,
  `mcp-gateway.kill_switch.released`
- Connections (pseudonymised): `mcp-gateway.connection.created`, `mcp-gateway.connection.revoked`
- Audit: `mcp-gateway.audit_records.exported`, `mcp-gateway.audit_records.expired`, `mcp-gateway.tenant_data.purged`
- Platform lifecycle: `mcp-gateway.person.erased`
- Re-identification: `mcp-gateway.reidentification.requested`, `mcp-gateway.reidentification.approved`,
  `mcp-gateway.reidentification.rejected`, `mcp-gateway.reidentification.closed`, `mcp-gateway.pseudonym.reidentified`
- Guided tour (names nobody): `mcp-gateway.tour.started`, `mcp-gateway.tour.step_reached`, `mcp-gateway.tour.tool_called`,
  `mcp-gateway.tour.left`, `mcp-gateway.tour.finished`

## Architecture

The gateway is a product of the Fundus platform: the platform provides sign-in, users, teams, tokens,
authorisation (SpiceDB) and navigation, and it is the single entry point for every request, MCP clients
included. It forwards each request with a short-lived product JWT, the only credential the service accepts.

| Path                                | What                                                                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `apps/module-mcp-gateway`           | Console, a module of the platform ([README](./apps/module-mcp-gateway/README.md))                                                  |
| `apps/service-mcp-gateway`          | API and MCP proxy in one service ([README](./apps/service-mcp-gateway/README.md))                                                  |
| `packages/mcp-gateway-contracts`    | Events, permissions, extension points ([README](./packages/mcp-gateway-contracts/README.md))                                       |
| `packages/mcp-gateway-authz`        | Internal: SpiceDB schema fragment and its names ([README](./packages/mcp-gateway-authz/README.md))                                 |
| `packages/mcp-gateway-sdk`          | API client ([README](./packages/mcp-gateway-sdk/README.md))                                                                        |
| `packages/mcp-gateway-upstream`     | Internal: client for upstream MCP servers ([README](./packages/mcp-gateway-upstream/README.md))                                    |
| `deploy/`                           | Compose bundle: the platform 0.87.0 (its four images) and two replicas of each gateway image ([README](./deploy/README.md))        |
| `deploy/charts/fundus-mcp-gateway`  | Umbrella Helm chart: `fundus-platform` 0.87.0, the service and the module ([README](./deploy/charts/fundus-mcp-gateway/README.md)) |
| `deploy/charts/service-mcp-gateway` | Helm chart of the service, a dependency of `fundus-mcp-gateway` ([README](./deploy/charts/service-mcp-gateway/README.md))          |
| `deploy/charts/module-mcp-gateway`  | Helm chart of the console module, a dependency of `fundus-mcp-gateway`                                                             |
| `tooling/mcp-gateway-installation`  | Internal: client of a running installation for the benchmark and the demo's seed                                                   |
| `scripts/smoke-test`                | Smoke tests of the Compose bundle and the chart                                                                                    |
| `scripts/demo`                      | The local demo's scripts, seed and stub servers ([guide](./.docs/demo.md))                                                         |

- Every `tools/call` is checked in SpiceDB without a cache, and every list is filtered the same way.
- A call is no event: its audit record is committed in one transaction and goes only to the audit log.
  Changes of state are events; their types and schemas are in the contracts package.
- The platform's `platform.user.*`, `platform.tenant.*` and `platform.product.*` events arrive as signed
  webhooks: a deleted person is erased, a deactivated person's connections are revoked, the definition checks
  pause while a tenant is suspended or the gateway disabled for it, and a deleted tenant, or the gateway's data
  of a tenant, is purged and the deletion confirmed. The events about secrets (`platform.secret.*` and more)
  drop resolved values in every replica.
- Performance target: under 20 ms p95 and 50 ms p99 added latency at 500 calls/s per instance, checked by a
  benchmark in CI ([bench/README.md](./apps/service-mcp-gateway/bench/README.md)).

The service and the console ship as two images, each with its own version, so either can be updated without the
other: `ghcr.io/funduslabs/service-mcp-gateway` (`apps/service-mcp-gateway/Dockerfile`, a Nitro server without any
file of the console) and `ghcr.io/funduslabs/module-mcp-gateway` (`apps/module-mcp-gateway/Dockerfile`, the
console's build served as static files). Both serve only mutual TLS with the installation's internal authority.
[`deploy/`](./deploy/README.md) runs them with the platform, its SMTP mail service, PostgreSQL, SpiceDB, Valkey and Mailpit.

## Development

Requires Node.js 24 (see `.nvmrc`), pnpm 10, [mise](https://mise.jdx.dev) and Docker.

The `@fundusstack/*` packages are restricted on npm: export a read-only npm
token of the organisation `fundusstack` as `NPM_READ_TOKEN`, which `.npmrc`
reads.

```bash
mise install      # the command-line tools of mise.toml
pnpm install
pnpm check:push   # every check that needs no service tests (pre-push hook)
pnpm check        # check:push, then the Cucumber features of the service and the module tests of the console
pnpm check:commits <base> <head>   # checks every commit after the base
pnpm scan:dependencies   # Trivy: fixable HIGH/CRITICAL findings and licences of the dependencies (CI runs it)
```

CI (`.github/workflows/ci.yml`) runs on every pull request and, through
`release.yml`, on every push to `main`, always on Blacksmith runners: it
scans the dependencies, runs `pnpm check:commits` over the pull request's or
push's commits and `pnpm check:smoke` (`pnpm check` on `release/*` branches),
builds and scans every image with Trivy, starts every Compose file of
`deploy/` from empty volumes, and installs the chart on kind.

For a change across repositories, `pnpm link ../fundusstack/packages/<name>`
uses a local build of a stack package; commit only published versions.

### Releases

Published packages (`@fundusstack/mcp-gateway-contracts`,
`@fundusstack/mcp-gateway-sdk`) are released like
the ones of `fundusstack`: every change adds a changeset (`pnpm changeset`).
On every push to `main`, `.github/workflows/release.yml` runs the CI checks,
publishes every package whose version is not in the registry yet
(`pnpm release`) and opens or updates the "Version packages" pull request.
Merging it publishes the new versions. A new version of
`@fundusstack/service-mcp-gateway` (private, versioned by Changesets too)
publishes the image `ghcr.io/funduslabs/service-mcp-gateway` and the charts
`oci://ghcr.io/funduslabs/charts/service-mcp-gateway` and
`oci://ghcr.io/funduslabs/charts/fundus-mcp-gateway`, the umbrella. A new version of
`@fundusstack/module-mcp-gateway` publishes the image
`ghcr.io/funduslabs/module-mcp-gateway` and the chart
`oci://ghcr.io/funduslabs/charts/module-mcp-gateway`. Each image is scanned with
Trivy before it is pushed. Every image and chart is signed keyless with cosign
and gets a SLSA build provenance (`scripts/signArtifact.sh`);
operators verify them as
[the chart describes](./deploy/charts/fundus-mcp-gateway/README.md#verify-the-signatures). A change to
the service adds a changeset for `@fundusstack/service-mcp-gateway`, and a
change to the console one for `@fundusstack/module-mcp-gateway`. CI reads the `@fundusstack/*` packages with the repository secret
`NPM_READ_TOKEN`, and the private platform images and charts on ghcr.io
with the workflow's `GITHUB_TOKEN` (`packages: read`; the repository needs
read access to each package under _Manage Actions access_); the gateway's own packages
are published to npm (`https://registry.npmjs.org/`) with the repository
secret `NPM_TOKEN`, a granular npm token for `@fundusstack`.

## License

[Apache-2.0](./LICENSE)
