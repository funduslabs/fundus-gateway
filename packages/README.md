# Packages

Libraries of the MCP Gateway: `packages/mcp-gateway-<part>` →
`@fundusstack/mcp-gateway-<part>`:

- `mcp-gateway-contracts` (published): manifest, events, permissions, plugin
  slots, service hooks, API schema. Extensions depend on this, never on the apps.
- `mcp-gateway-sdk` (published): API client.
- `mcp-gateway-domain` (internal, not published): domain logic.

Same package layout as in `fundusstack` (`exports` → `src`,
`publishConfig.exports` → `dist`, tsdown, Vitest); `tsconfig.json` extends
`../../tsconfig.base.json`.
