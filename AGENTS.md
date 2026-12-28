# AGENTS.md

Entry point for anyone, human or coding agent, who works in this repository.

## What this is

The **Fundus Gateway**: the control layer through which an organisation approves, governs and proves
every access of AI agents to internal systems over MCP. This repository is the open-source edition:
self-hosted, Apache-2.0. Scope and architecture: [README.md](./README.md).

## Layout

| Path                                 | Contents                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------- |
| `apps/module-gateway`                | Console: Module Federation remote that the platform host loads              |
| `apps/service-gateway`               | Backend: API and MCP proxy, features, migrations, OpenAPI, benchmarks       |
| `packages/gateway-sdk`               | Public on npm: API client, events, permissions, slug, extension points      |
| `tooling/gateway-installation`       | Internal: client of a running installation (benchmark, demo seed)           |
| `deploy/`                            | Compose bundle, Helm chart and the local demo's Compose file and templates  |
| `scripts/`                           | Scripts of the root `package.json` and the CI workflows: smoke tests, demo  |
| `.docs/`                             | User, operator and API documentation; vendor notes of the catalog templates |
| `.agents/skills/`                    | Agent skills; `.claude/skills` is a symbolic link to it                     |
| `.changeset/`, `.github/`, `.husky/` | Pending changesets, CI workflows, Git hooks                                 |

## Commands

```bash
mise install                       # the command-line tools of mise.toml (gitleaks, oasdiff, helm, …)
pnpm install
pnpm check:push                    # OpenAPI, format, lint, secrets, shell and YAML, types, tests, missing scenarios, build (pre-push hook, needs Docker)
pnpm check                         # check:push, then the Cucumber features and the module tests (CI, for a release and a hotfix)
pnpm test:smoke                    # the features tagged @smoke, a quick check while developing (needs Docker)
pnpm check:smoke                   # check:push, the smoke tests and the module tests (CI, for a pull request to next)
pnpm check:commits <base> <head>   # message, scope, secrets, changesets, migrations and breaking changes of every commit
pnpm scan:dependencies             # Trivy over the installed dependencies: vulnerabilities and licences (CI, not check:push)
pnpm openapi:export                # after a change to route metadata: rewrite apps/service-gateway/openapi/v1.json
pnpm format                        # oxfmt
pnpm lint                          # oxlint, with type information (oxlint-tsgolint)
pnpm changeset                     # record a change to the SDK, the service or the console: patch or minor, never major below 1.0.0
pnpm changeset:version             # raise the version of everything (release:start does it; you only for a hotfix)
pnpm release:start                 # owners only: open the pull request that releases next, or update it after a fix
```

Dependency versions live in the `catalog:` of `pnpm-workspace.yaml`. `pnpm install` takes no version younger
than 3 days, except of `@fundusstack/*`, and fails on a dependency with an install script until
`pnpm-workspace.yaml` lists it under `onlyBuiltDependencies` (its script runs) or `ignoredBuiltDependencies`
(it does not). Renovate takes its settings from the preset of the workspace repository.

## Branches and releases

- `next` is the default branch: create every branch from it and open every pull request to it. `main` holds what customers
  have and changes only through releases (`release/<version>`, created from `next`) and hotfixes (`hotfix/<summary>`,
  created from `main`). How to contribute: [CONTRIBUTING.md](./CONTRIBUTING.md).
- An owner releases with `pnpm release:start`: it creates `release/<version>` and its pull request to `main`. Every test runs
  there, and merging it publishes. When a test fails, merge the fix into `next` and run the command again.
- Pull requests to `main` are merged with a merge commit, so `next` and `main` share their commits; those to `next` by rebase.
- Everything here has one version: the SDK, the deployables, the tooling and the charts.

| Workflow         | Runs                                                         | Does                                                                        |
| ---------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `ci.yml`         | Pull requests, pushes to `next`, and called by `release.yml` | The checks: smoke tests for `next`, every test for `main`                   |
| `release.yml`    | Every push to `main`                                         | Every test again, then publishes, tags, and brings `main` back into `next`  |
| `merge-back.yml` | Started by an owner                                          | Moves `next` to a merge of `main` whose conflicts were resolved on a branch |
| `scan.yml`       | Every day                                                    | Scans the published images and the dependencies of `main`                   |
| `benchmark.yml`  | Every weekday night, on `main`, and on demand                | Measures the call path                                                      |

A failed publication or scan opens an issue for the owners in `.github/CODEOWNERS`.

## Where the rules live

The binding rules for development (layout, version control, CI, dependencies, testing, code style, HTTP
APIs, security, observability, documentation) and the architecture of the platform are in the
documentation vault of the internal `workspace` repository, not here. In a `workspace` checkout this
repository is `repositories/fundus-gateway`: start at the `AGENTS.md` of the checkout's root and read
the policy chapter that covers your change before you make it.

## Rules of this repository

- Logic that is useful beyond MCP (sign-in, permissions, secrets, events, UI building blocks, …) belongs in
  `fundus-stack` as a shared package; consume its published version. Only MCP-specific logic lives here.
- The open-source edition runs from a container image with PostgreSQL and configuration, without Fundus
  Cloud.
- Code, comments, documentation and commit messages are in English.
- oxlint checks names, types and JSDoc (07 Code style § 7.6, § 7.7, § 7.13) and every rule of § 7.16 (3),
  among them at most 200 lines per file and, per function, 40 lines, 3 parameters, a complexity of 10 and a
  nesting depth of 2, in every `src/` of `apps/`, `packages/` and `tooling/`. Tests, stories and the SDK's
  generated code are exempt where the paragraph allows it (`.oxlintrc.json`). A module-level `let`
  (§ 7.12 (1)) is checked in review.
- **This repository is public.** No customer names, interview notes, pricing, competitor analysis or
  other confidential information, and no text copied from the internal vault's strategy or discovery notes.

## Definition of done

- `pnpm check` passes.
- `README.md` and `.docs/` describe the change.
- A changeset for every change to `gateway-sdk`, `service-gateway` or `module-gateway`.
