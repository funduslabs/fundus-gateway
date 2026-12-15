---
"@fundusstack/mcp-gateway-contracts": minor
"@fundusstack/mcp-gateway-sdk": minor
---

**Breaking:** the packages move from `@funduslabs` on GitHub Packages to
`@fundusstack` on npm (`https://registry.npmjs.org/`). The code is the same;
only the name and the registry change. Releases of the old names stop, and
the old names are deprecated.

Migrate a consumer once: replace `@funduslabs/mcp-gateway-` with
`@fundusstack/mcp-gateway-` in every `package.json` and import, map
`@fundusstack` to `https://registry.npmjs.org/` in `.npmrc` with a token of
the npm organisation `fundusstack` (the packages are restricted), and run
`pnpm install`. The `fundusstack` packages these depend on still come from
`@funduslabs` on GitHub Packages.
