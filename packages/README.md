# Packages

Libraries of the MCP Gateway: `packages/mcp-gateway-<part>` →
`@funduslabs/mcp-gateway-<part>` (`@fundusstack` after the move to public
npm, ADR G-0015):

- `mcp-gateway-contracts` (published): manifest, event prefix and source, ID
  prefixes, plugin slots; permissions, SpiceDB fragment and event types follow.
  Extensions depend on this, never on the apps.
- `mcp-gateway-sdk` (published): API client.
- `mcp-gateway-domain` (internal, not published): domain logic.
- `mcp-gateway-upstream` (internal, not published): the client for upstream
  MCP servers and the stub MCP server for tests (ADR 0005).

Same package layout as in `fundusstack` (`exports` → `src`,
`publishConfig.exports` → `dist`, tsdown, Vitest); `tsconfig.json` extends
`@funduslabs/tsconfig/library.json`. A published package sets `repository`
(with `directory`) and `publishConfig` `registry: https://npm.pkg.github.com`
and `access: restricted` (ADR G-0015).
