---
"@fundusstack/service-mcp-gateway": minor
---

The gateway writes every event into its outbox in the plain envelope (`id`, `type`, `tenantId`, `occurredAt`, `actor`, `data`, `audience`; no `source`), named `mcp-gateway.<resource>.<event>`, and parses it with the contracts' `eventSchema` first. `x-fundus-events` and the documentation name the new types. The manifest at `/.well-known/fundus-manifest` no longer has `events`: its notifications name the new types. fundus-platform 0.2 still receives every event under its earlier type (`mcp_gateway.server_registered`), which `/fundus-manifest.json` keeps declaring, until the gateway moves to platform 0.7.
