# Fundus MCP Gateway

> The control layer through which a large organisation approves, governs and
> proves every access of AI agents to internal systems via MCP.

**Status:** in development, not released yet. Part of the
[Fundus Stack](https://github.com/funduslabs/fundusstack).

## Problem

Employees connect Claude, Copilot, Cursor or their own agents via MCP to
Jira, Confluence, SAP or databases, often with personal tokens, locally, and
without IT security knowing. Existing gateways solve parts of this, but none
combines deep governance, corporate integrations (IAM, IGA, Vault, SIEM,
ITSM) and a UI that business units understand.

**Promise:** every tool call of an agent is tied to a person, a purpose and a
policy, and "who saw which data when" is answered in seconds.

## Who uses it

CISO and IT security, platform team, IAM team, compliance and internal audit,
data protection officer, business users, and developers publishing MCP servers.

## Compliance drivers

EU AI Act (AI inventory), DORA (ICT third-party register, logging), ISO 27001
Annex A, BAIT/VAIT, NIS2, SOC 2, GDPR Art. 30 (records of processing) and
data residency.

## Design principles

- Default-deny; every call has a person, an agent and a purpose.
- Data stays where the customer decides.
- Integrate instead of replace.
- Simple UI and full policy-as-code on the same object; everything is code.
- Simulate before enforcing.
- Open standards: MCP, OAuth 2.1, RFC 8693, SCIM 2.0, OpenTelemetry, Cedar, AuthZEN.
- No model lock-in.

## Scope of the open-source edition

First release (being finalised):

- Gateway for MCP (Streamable HTTP), virtual servers, filtered tool discovery
- Catalog of MCP servers with a basic approval process
- Policies per tool (allow / deny)
- Login via OIDC (e.g. Microsoft Entra ID, Okta), platform roles, agent identities
- Audit events for every tool call, a local log, and `FundusEvent`s for integration
- Self-hosted: container images, PostgreSQL, Helm chart for Kubernetes

**Out of scope:** chat client, agent framework, general integration platform.

The open-source edition runs standalone. Fundus Cloud
adds a central audit trail, compliance reports, additional login methods,
integration with other Fundus products and SLAs.

## In the Fundus Stack

Uses the shared building blocks from `fundusstack`:

- `@fundusstack/core`: errors, config, logging, IDs, `FundusEvent`
- `@fundusstack/auth`: sessions, SSO, platform roles as RBAC policy (`policy:publish`, ...)
- `@fundusstack/ui`: shared login screen

Anything the gateway needs that is useful beyond MCP (identity server,
policies, approvals, secrets, connectors) is built as a shared package in
`fundusstack` and consumed here.

**Emits events** (`FundusEvent` types, initial set):

- `mcp_gateway.tool_called`, `mcp_gateway.tool_denied`, `mcp_gateway.approval_requested`
- `mcp_gateway.server_approved`, `mcp_gateway.server_blocked`
- `mcp_gateway.policy_activated`, `mcp_gateway.kill_switch_triggered`
- `mcp_gateway.agent_registered`, `mcp_gateway.agent_suspended`

## Architecture (proposed)

The gateway runs inside the Fundus platform, which provides login, users,
tenants, roles and navigation (ADR G-0008).

| Path                             | What                                                                       |
| -------------------------------- | -------------------------------------------------------------------------- |
| `apps/module-mcp-gateway`        | Admin console: registry, approvals, policy administration (MF remote)      |
| `apps/service-mcp-gateway`       | Control plane: REST API, registry, policy administration                   |
| `apps/service-mcp-gateway-proxy` | Data plane: gateway, local policy decision point, audit pipeline           |
| `packages/mcp-gateway-contracts` | `@fundusstack/mcp-gateway-contracts`: manifest, events, permissions, slots |
| `packages/mcp-gateway-sdk`       | `@fundusstack/mcp-gateway-sdk`, API client                                 |
| `deploy/`                        | Open-source bundle: platform images plus the gateway images                |

Storage: PostgreSQL (configuration), S3-compatible object storage (audit
archives). The data plane targets < 5 ms p95 overhead at 5,000 calls/s per
instance, so its implementation language needs an ADR before code
(TypeScript vs. Rust/Go vs. building on an existing open-source data plane).
Decisions: [docs/decisions/](./docs/decisions/README.md).

## Development

Requires Node.js 22.18+ (see `.nvmrc`) and pnpm 10.

```bash
pnpm install
pnpm check        # format, lint, sherif, knip, typecheck, test, build, publint
```

## License

[Apache-2.0](./LICENSE)
