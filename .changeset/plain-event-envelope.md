---
"@fundusstack/mcp-gateway-contracts": minor
---

**Breaking:** the events are in the plain envelope of the platform's webhooks and realtime channel. `eventSchema` and `McpGatewayEvent` have exactly `id`, `type`, `tenantId`, `occurredAt`, `actor`, `data` and `audience`, without `source`. Every type is `mcp-gateway.<resource>.<event>`, such as `mcp-gateway.server.registered` (before `mcp_gateway.server_registered`), and the keys of `eventCatalogue` and `eventTypes` follow. A pseudonym as actor is `{ type: "user", id: "psn_…" }` without `pseudonymous`, the gateway is `{ type: "system" }` without an id, and a service account's `act` is `{ sub }`. `eventPrefix` and `eventSource` are gone, and so is the dependency on `@funduslabs/core`. The new type `McpGatewayEventAudience` is an entry of `audience`. The deprecated `manifest` still lists the earlier types, which fundus-platform 0.2 accepts.
