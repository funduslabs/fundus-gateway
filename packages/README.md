# Packages

Libraries of the Gateway: `packages/gateway-<part>` →
`@fundusstack/gateway-<part>`:

- `gateway-sdk` (private until something outside the repository needs it): the
  API client and its React hooks; in `/contracts`, the events, tenant-wide
  permissions and slug; in `/extension-points`, the extension points of the
  console. Extensions depend on this, never on the apps.
- `gateway-authz` (internal, not published): the SpiceDB schema fragment,
  its object types and per-object permissions.
- `gateway-upstream` (internal, not published): the client for upstream
  MCP servers.

Same package layout as in `fundusstack` (`exports` → `src`,
`publishConfig.exports` → `dist`, tsdown, Vitest); `tsconfig.json` extends
`@fundusstack/platform-sdk/tsconfig/library.json`. `gateway-sdk` keeps what a published package needs: `repository`
(with `directory`) and `publishConfig` `registry: https://registry.npmjs.org/`
and `access: restricted`.
