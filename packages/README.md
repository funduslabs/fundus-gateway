# Packages

Libraries of the MCP Gateway: `packages/mcp-gateway-<part>` →
`@fundusstack/mcp-gateway-<part>`:

- `mcp-gateway-contracts` (published): manifest, event prefix and source,
  permissions, SpiceDB fragment, event types and, in `/extension-points`, the
  extension points of the console.
  Extensions depend on this, never on the apps.
- `mcp-gateway-sdk` (published): API client.
- `mcp-gateway-domain` (internal, not published): domain logic.
- `mcp-gateway-upstream` (internal, not published): the client for upstream
  MCP servers and the stub MCP server for tests.

Same package layout as in `fundusstack` (`exports` → `src`,
`publishConfig.exports` → `dist`, tsdown, Vitest); `tsconfig.json` extends
`@funduslabs/tsconfig/library.json`. A published package sets `repository`
(with `directory`) and `publishConfig` `registry: https://registry.npmjs.org/`
and `access: restricted`.
