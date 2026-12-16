# Packages

Libraries of the MCP Gateway: `packages/mcp-gateway-<part>` →
`@fundusstack/mcp-gateway-<part>`:

- `mcp-gateway-contracts` (published): events, tenant-wide permissions, slug
  and, in `/extension-points`, the extension points of the console.
  Extensions depend on this, never on the apps.
- `mcp-gateway-sdk` (published): API client.
- `mcp-gateway-domain` (internal, not published): domain logic.
- `mcp-gateway-authz` (internal, not published): the SpiceDB schema fragment,
  its object types and per-object permissions.
- `mcp-gateway-upstream` (internal, not published): the client for upstream
  MCP servers and the stub MCP server for tests.

Same package layout as in `fundusstack` (`exports` → `src`,
`publishConfig.exports` → `dist`, tsdown, Vitest); `tsconfig.json` extends
`@fundusstack/tsconfig/library.json`. A published package sets `repository`
(with `directory`) and `publishConfig` `registry: https://registry.npmjs.org/`
and `access: restricted`.
