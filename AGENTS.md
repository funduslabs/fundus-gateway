# AGENTS.md

Guidance for anyone (human or coding agent) working in this repository.
Tool-agnostic on purpose: no instructions here depend on a specific assistant.

## What this is

The **Fundus MCP Gateway**: the control layer through which a large
organisation approves, governs and proves every access of AI agents to
internal systems via MCP. This repository is the **open-source edition**:
self-hosted, standalone, Apache-2.0.

It is one product of the Fundus Stack. Shared building blocks (`@funduslabs/core`,
`@funduslabs/auth`, `@funduslabs/ui`, ...; the scope is `@fundusstack` after
the move to public npm, ADR G-0015) and stack-wide conventions live in the
`fundusstack` repository. Work from the `workspace` checkout (ADR G-0009): its
`AGENTS.md` holds the rules for every repository and its Obsidian vault `docs/`
all documentation, including this product's ADRs. Read first: `README.md`, then `fundusstack/docs/architecture.md`
and `fundusstack/docs/conventions.md`.

## Layout

Layout and naming follow ADR G-0008, ADR G-0011 and `fundusstack/docs/conventions.md`.

| Path                          | Contents                                                                          |
| ----------------------------- | --------------------------------------------------------------------------------- |
| `apps/module-mcp-gateway`     | Frontend: Module Federation remote loaded by the platform                         |
| `apps/service-mcp-gateway`    | Backend: API and MCP proxy; built into the one image with the module (ADR G-0011) |
| `packages/mcp-gateway-<part>` | `contracts` and `sdk` (published), `domain` (internal)                            |
| `deploy/`                     | Open-source bundle: platform images plus the gateway image; `charts/`: Helm chart |
| `docs/api.md`                 | Gateway API: resource model, tags, permissions per resource (ADR G-0013)          |
| `docs/*.md`                   | Operator guide, SIEM export, data and pseudonymisation, user guide                |
| `docs/templates/`             | Vendor research of the catalog templates; opt-in templates as JSON files          |

## Reusable code becomes a module

**Before building anything, ask: could another Fundus project use this?** If
yes, it is a module, not product code. This applies even if only one product
needs it today.

Always modules: login, SSO and sessions, users and tenants, roles and
permissions, approvals, policies, secrets and credentials, connectors (IdP,
IGA, ITSM, SIEM, messaging), HTTP server setup, database access, event
publishing, audit hooks, and UI building blocks (login screen, layout,
navigation, tables, forms).

1. **Look for an existing module first:** the building-blocks table in
   `fundusstack/docs/architecture.md` (and, for Fundus team members, the
   private modules of the organisation). Extend
   it instead of writing a second one.
2. **Otherwise create a new module** where it belongs:

   | The module is                              | Where                                                                         |
   | ------------------------------------------ | ----------------------------------------------------------------------------- |
   | Reusable and open source (the default)     | `fundusstack/packages/<name>` → `@funduslabs/<name>` (skill `shared-package`) |
   | Reusable but confidential or Cloud-only    | a private module of the organisation, never a public repository               |
   | Specific to one product (its domain logic) | that product's repository                                                     |

3. **Products use modules only through their public API** (`src/index.ts`).
   Never copy code between products, never import another product's app.
4. **Keep product logic out of the module.** The product passes in
   configuration, callbacks or adapters.
5. **When unsure, make it a module** and tell the person you are working with
   that you created one. Moving code back into a product is easy; extracting
   it later is not.

## Working model

1. **Scope is in `README.md`.** Build what is listed there for the
   open-source edition; propose anything beyond it before building it.
2. **Reuse before build.** Config via `loadConfig`, logging via
   `createLogger`, IDs via `createId`, permissions via SpiceDB through the
   platform's authorisation API (`@funduslabs/authz`), sign-in through the
   platform, errors as `FundusError` (ADR G-0011).
   Never reimplement them.
3. **Reusable things are modules, not gateway code** (see above). Build them
   in `fundusstack` (skill `shared-package` there) and consume the published
   version here (ADR G-0005). For local development,
   `pnpm link ../fundusstack/packages/<name>`. Only MCP-specific logic lives here.
4. **Every state change emits a `FundusEvent`** with `source: "fundus-mcp-gateway"`
   and a `tenantId` on every record and event.
5. **Open-source edition only.** Cloud-only features (central audit trail,
   compliance reports, additional login methods) are not built here; provide
   extension points (`FundusEvent`, webhooks, plugin slots) instead (ADR G-0004, G-0011).
6. **Self-hosting first:** runs from a container image with PostgreSQL and
   environment config, without any Fundus Cloud service or other Fundus product.
7. **Decisions get an ADR in the workspace vault**, in
   `docs/products/mcp-gateway/decisions/`, never in this repository. The ADRs cited in this repository (`ADR NNNN`, `ADR G-NNNN`) are being rewritten; until then they are kept read-only in `workspace/tmp/adrs/`.

## Rules

- Naming, permissions, events and package rules: `fundusstack/docs/conventions.md`.
  Event types `mcp_gateway.<snake_resource>_<past_tense>` (ADR G-0014), for
  example `mcp_gateway.server_approved`. Tenant-wide permissions
  `mcp_gateway.<verb>_<noun>`, declared in the manifest and given through roles
  (ADR G-0012 §6.6), for example `mcp_gateway.approve_servers`. Per-object
  permissions only in the SpiceDB fragment as `mcp_gateway/<definition>#<permission>`,
  for example `mcp_gateway/tool#call` (ADR 0001).
- UI is deliberately minimal for now. No design system work unless asked.
- Code, comments, docs and commit messages in English.
- **This repository will be public.** No customer names, interview notes,
  pricing, competitor analysis, Cloud plans or other confidential information.

## Commands

```bash
mise install                       # the command-line tools of mise.toml (gitleaks, oasdiff, helm, …)
pnpm install
pnpm check:push                    # OpenAPI, format, lint, secrets, shell and YAML, types, tests, build (pre-push hook, needs Docker)
pnpm check                         # check:push, then the Cucumber features
pnpm check:commits <base> <head>   # message, scope, secrets, changesets and breaking changes of every commit
pnpm openapi:export                # after a change to route metadata: rewrite apps/service-mcp-gateway/openapi/v1.json
pnpm format                        # oxfmt
pnpm lint                          # oxlint
pnpm changeset                     # record a change to a published package
```

Dependency versions live in the `catalog:` of `pnpm-workspace.yaml`, aligned
with `fundusstack`; `@funduslabs/*` are published versions from GitHub Packages
(ADR G-0015; `pnpm install` needs a `read:packages` token in `~/.npmrc`, see
`README.md`). Packages extend `@funduslabs/tsconfig/library.json`. Published
packages set `repository` and `publishConfig.registry`/`access` like
`packages/mcp-gateway-contracts`; `.github/workflows/release.yml` publishes them.

## Definition of done

- `pnpm check` passes.
- `README.md` reflects scope and architecture.
- Changeset added for every changed published package.
- ADR written for decisions that change the architecture.
