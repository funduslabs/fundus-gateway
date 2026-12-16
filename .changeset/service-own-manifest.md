---
"@fundusstack/service-mcp-gateway": patch
---

The service holds its earlier manifest, the MCP error codes and the audience of its events itself, and the SpiceDB schema fragment with its object types and permissions comes from the new internal package `@fundusstack/mcp-gateway-authz`. `/fundus-manifest.json` now names the service's version instead of the contracts package's.
