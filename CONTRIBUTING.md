# Contributing

1. Read [README.md](./README.md) for scope and architecture, and the
   [AGENTS.md](./AGENTS.md) for the layout, the commands and where the rules live.
2. Shared functionality (useful beyond MCP) goes into
   [fundusstack](https://github.com/funduslabs/fundus-stack), not here.
3. Write commit messages and the pull request title as
   [Conventional Commits](https://www.conventionalcommits.org/)
   (`feat(proxy): …`). Git hooks lint staged files on commit, check the
   message, and run `pnpm check:push` on push,
   which needs Docker and the tools of `mise.toml` (`mise install`).
4. Run `pnpm check` and `pnpm check:commits main HEAD` before opening a pull request. Dependency updates come from
   Renovate and merge automatically when CI is green.
5. Add a changeset (`pnpm changeset`) for every change to `gateway-sdk`, `service-gateway` or
   `module-gateway`.
6. Document what a user, an operator or a client of the API sees in [`.docs/`](./.docs/), in the same
   pull request as the change.
7. This repository will be public: no customer names, pricing or other confidential information, in code,
   comments, documentation or commit messages.
