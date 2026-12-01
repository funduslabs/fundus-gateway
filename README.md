# Fundus MCP Gateway

> Self-hosted MCP gateway through which security and platform teams approve,
> govern and stop every AI agent access to internal systems, with an audit
> trail the works council can sign off.

**Status:** in development, not released yet. Part of the
[Fundus Stack](https://github.com/funduslabs/fundusstack).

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
- Nothing changes silently: a changed tool or prompt definition blocks its server until it is re-approved.
- Integrate instead of replace (vaults, SIEMs, vendor MCP servers).
- Simple UI and an API for the same objects; observe before enforcing.
- Open standards: MCP, OAuth 2.1, OpenTelemetry, OCSF.
- No model lock-in: any MCP client and any model.

## Scope of the open-source edition

First release:

- Gateway for MCP 2026-07-28 over Streamable HTTP (remote servers),
  virtual servers that bundle tools, prompts and resources from several servers,
  filtered discovery
- Catalog with an approval process and templates for vendor MCP servers
  (Microsoft 365, Jira, Confluence, ServiceNow)
- Permissions per user, team and service account for tools, prompts,
  resources and sampling, each with its own permission; completion follows
  the prompt or resource it completes; observe mode per server; kill switch
  for a server, a tool or prompt, or a person
- Sign-in for MCP clients: "Connect" in Claude, Cursor or VS Code opens the
  platform login in the browser (OAuth with PKCE); one platform account
  signs in to the console and every MCP client, and the client receives a
  personal access token limited to the gateway, revocable at any time
- Credentials: OAuth per person to the target system with "My connections"
  and revocation, secret references to HashiCorp Vault and Azure Key Vault,
  dynamic secrets from Vault
- Supply-chain controls: tool and prompt definitions pinned by hash, re-approval on change
- Audit log of every call, pseudonymised by default, four-eyes
  re-identification, export as JSON and OCSF, forwarding to a SIEM through
  the platform's webhooks
- Self-hosted: container image, PostgreSQL, Helm chart for Kubernetes

**Out of scope:** chat client, agent framework, general integration
platform, hosting stdio servers, model access (LLM gateway).

The open-source edition runs standalone. Fundus Cloud adds sign-in with
the organisation's identity provider (single sign-on) and what builds on it,
such as token exchange (RFC 8693) for internal APIs, a tamper-evident
audit trail with retention, compliance reports, additional login methods,
integration with other Fundus products and SLAs.

## In the Fundus Stack

The gateway is a product of the Fundus platform (ADR G-0011): the platform
provides login, users, teams, tokens, authorisation (SpiceDB) and
navigation, and it is the single entry point for every request, MCP clients
included.

Uses the shared building blocks from `fundusstack`: `@fundusstack/core`,
`config`, `server`, `authz`, `events-server`, `ui`, `module-sdk`, and the
planned `secrets`, `approvals` and `pseudonymization`. Anything the gateway
needs that is useful beyond MCP is built as a shared package in
`fundusstack` and consumed here.

**Emits events** (`FundusEvent` types, initial set):

- `mcp_gateway.server_registered`, `mcp_gateway.server_approved`, `mcp_gateway.server_blocked`, `mcp_gateway.server_observe_mode_changed`
- `mcp_gateway.tool_definition_changed`, `mcp_gateway.prompt_definition_changed`, `mcp_gateway.tool_approved`, `mcp_gateway.prompt_approved`
- `mcp_gateway.permission_granted`, `mcp_gateway.permission_revoked`
- `mcp_gateway.kill_switch_triggered`, `mcp_gateway.kill_switch_released`, `mcp_gateway.connection_created`, `mcp_gateway.connection_revoked`
- `mcp_gateway.reidentification_requested`, `mcp_gateway.reidentification_approved`, `mcp_gateway.reidentification_rejected`,
  `mcp_gateway.reidentification_closed`, `mcp_gateway.pseudonym_reidentified`
- `mcp_gateway.audit_records_exported`, `mcp_gateway.audit_records_expired`
- `mcp_gateway.server_updated`
- `mcp_gateway.tool_called`, `mcp_gateway.tool_denied`, `mcp_gateway.prompt_retrieved`, `mcp_gateway.prompt_denied`,
  `mcp_gateway.resource_read`, `mcp_gateway.resource_denied`, `mcp_gateway.completion_requested`,
  `mcp_gateway.completion_denied` (one event per call, like every other event)

## Architecture (proposed)

| Path                             | What                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------- |
| `apps/module-mcp-gateway`        | Console: catalog, approvals, permissions, audit (Module Federation remote)      |
| `apps/service-mcp-gateway`       | API and MCP proxy in one service, shipped together with the module as one image |
| `packages/mcp-gateway-contracts` | `@fundusstack/mcp-gateway-contracts`: manifest, events, SpiceDB fragment, slots |
| `packages/mcp-gateway-sdk`       | `@fundusstack/mcp-gateway-sdk`, API client                                      |
| `deploy/`                        | Open-source bundle: platform images plus the gateway image                      |

MCP traffic reaches the gateway through the platform proxy: the client
sends its personal access token to the tenant origin, the platform
authenticates it and forwards the request with its short-lived JWT. Every
`tools/call`, prompt, resource and sampling request is checked in SpiceDB,
without a cache, and every list is filtered the same way (access model:
[ADR 0001](./docs/decisions/0001-access-model-and-spicedb-schema.md)).
Each audited call's final state and its `FundusEvent` are committed in one transaction;
what the record holds, how it is pseudonymised, re-identified and deleted is
[ADR 0003](./docs/decisions/0003-audit-record-pseudonymisation-and-reidentification.md).
The MCP endpoint, names, pinning, upstream address checks, limits and error
mapping are set by [ADR 0002](./docs/decisions/0002-mcp-proxy-design.md).
Performance target for 1.0: under 20 ms p95 and 50 ms p99 added latency at
500 calls/s per instance, scaling horizontally, checked by a benchmark in CI
that includes event delivery.
API resources, paths and permissions per operation: [docs/api.md](./docs/api.md).
Decisions: [docs/decisions/](./docs/decisions/README.md).

## Development

Requires Node.js 22.18+ (see `.nvmrc`) and pnpm 10.

```bash
pnpm install
pnpm check        # format, lint, sherif, knip, typecheck, test, build, publint
```

## License

[Apache-2.0](./LICENSE)
