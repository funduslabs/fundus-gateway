---
"@fundusstack/mcp-gateway-contracts": minor
---

**Breaking:** the values of `permissions` are named by the slug, `mcp-gateway.<name>` (before `mcp_gateway.<name>`), as the platform names them since it composes permission ids from the product slug. The SpiceDB names do not change (`tenant#mcp_gateway_<name>`); the new `spiceDbPermissionNameOf` turns one into the other. `manifest` and `manifestPath` are deprecated: they are the manifest in the earlier format that the service still serves at `/fundus-manifest.json`, while it builds the current one itself and serves it at `/.well-known/fundus-manifest`.
