# Contributing

1. Read [README.md](./README.md) for scope and architecture, and the
   [Fundus Stack conventions](https://github.com/funduslabs/fundusstack/blob/main/docs/conventions.md).
2. Shared functionality (useful beyond MCP) goes into
   [fundusstack](https://github.com/funduslabs/fundusstack), not here.
3. Write commit messages and the pull request title as
   [Conventional Commits](https://www.conventionalcommits.org/)
   (`feat(proxy): …`). Git hooks lint staged files on commit, check the
   message, and run `pnpm check:push` on push,
   which needs Docker and the tools of `mise.toml` (`mise install`).
4. Run `pnpm check` and `pnpm check:commits main HEAD` before opening a pull request. Dependency updates come from
   Renovate and merge automatically when CI is green.
5. Add a changeset (`pnpm changeset`) for every change to a published package.
6. Architecture decisions get an ADR in the `workspace` repository, in
   `docs/products/mcp-gateway/decisions/`; this repository has no ADRs of its own.
