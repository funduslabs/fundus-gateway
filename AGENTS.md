# AGENTS.md

Entry point for anyone, human or coding agent, who works in this repository.

## What this is

The **Fundus MCP Gateway**: the control layer through which an organisation approves, governs and proves
every access of AI agents to internal systems over MCP. This repository is the open-source edition:
self-hosted, Apache-2.0. Scope and architecture: [README.md](./README.md).

## Layout

| Path                                 | Contents                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------- |
| `apps/module-mcp-gateway`            | Console: Module Federation remote that the platform host loads              |
| `apps/service-mcp-gateway`           | Backend: API and MCP proxy, features, migrations, OpenAPI, benchmarks       |
| `packages/mcp-gateway-contracts`     | Published: events, permissions, slug, extension points                      |
| `packages/mcp-gateway-authz`         | Internal: SpiceDB schema fragment, object types and object permissions      |
| `packages/mcp-gateway-sdk`           | Published: API client                                                       |
| `packages/mcp-gateway-upstream`      | Internal: client for upstream MCP servers                                   |
| `tooling/mcp-gateway-installation`   | Internal: client of a running installation (benchmark, demo seed)           |
| `deploy/`                            | Compose bundle, Helm chart and the local demo's Compose file and templates  |
| `scripts/`                           | Scripts of the root `package.json` and the CI workflows: smoke tests, demo  |
| `.docs/`                             | User, operator and API documentation; vendor notes of the catalog templates |
| `.agents/skills/`                    | Agent skills; `.claude/skills` is a symbolic link to it                     |
| `.changeset/`, `.github/`, `.husky/` | Pending changesets, CI workflows, Git hooks                                 |

## Commands

```bash
mise install                       # the command-line tools of mise.toml (gitleaks, oasdiff, helm, …)
pnpm install                       # needs a read:packages token, see README.md
pnpm check:push                    # OpenAPI, format, lint, secrets, shell and YAML, types, tests, missing scenarios, build (pre-push hook, needs Docker)
pnpm check                         # check:push, then the Cucumber features and the module tests
pnpm test:smoke                    # the features tagged @smoke, a quick check while developing (needs Docker and NPM_READ_TOKEN)
pnpm check:smoke                   # check:push, the smoke tests and the module tests (CI, except on release/*)
pnpm check:commits <base> <head>   # message, scope, secrets, changesets, migrations and breaking changes of every commit
pnpm scan:dependencies             # Trivy over the installed dependencies: vulnerabilities and licences (CI, not check:push)
pnpm openapi:export                # after a change to route metadata: rewrite apps/service-mcp-gateway/openapi/v1.json
pnpm format                        # oxfmt
pnpm lint                          # oxlint, with type information (oxlint-tsgolint)
pnpm changeset                     # record a change to a published package
```

Dependency versions live in the `catalog:` of `pnpm-workspace.yaml`. `pnpm install` takes no version younger
than 3 days, except of `@fundusstack/*`, and fails on a dependency with an install script until
`pnpm-workspace.yaml` lists it under `onlyBuiltDependencies` (its script runs) or `ignoredBuiltDependencies`
(it does not). Renovate takes its settings from the preset of the workspace repository.

## Where the rules live

The binding rules for development (layout, version control, CI, dependencies, testing, code style, HTTP
APIs, security, observability, documentation) and the architecture of the platform are in the
documentation vault of the internal `workspace` repository, not here. In a `workspace` checkout this
repository is `repositories/fundus-mcp-gateway`: start at the `AGENTS.md` of the checkout's root and read
the policy chapter that covers your change before you make it.

## Rules of this repository

- Logic that is useful beyond MCP (sign-in, permissions, secrets, events, UI building blocks, …) belongs in
  `fundusstack` as a shared package; consume its published version. Only MCP-specific logic lives here.
- The open-source edition runs from a container image with PostgreSQL and configuration, without Fundus
  Cloud.
- Code, comments, documentation and commit messages are in English.
- oxlint checks names, types and JSDoc (07 Code style § 7.6, § 7.7, § 7.13) and every rule of § 7.16 (3),
  among them at most 200 lines per file and, per function, 40 lines, 3 parameters, a complexity of 10 and a
  nesting depth of 2, in every `src/` of `apps/`, `packages/` and `tooling/`. Tests, stories and the SDK's
  generated code are exempt where the paragraph allows it (`.oxlintrc.json`). A module-level `let`
  (§ 7.12 (1)) is checked in review.
- **This repository will be public.** No customer names, interview notes, pricing, competitor analysis or
  other confidential information, and no text copied from the internal vault's strategy or discovery notes.

## Definition of done

- `pnpm check` passes.
- `README.md` and `.docs/` describe the change.
- A changeset for every changed published package.
