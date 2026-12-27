---
"@fundusstack/service-gateway": minor
---

**Breaking.** The Fundus MCP Gateway is now the Fundus Gateway, with the slug `gateway`. The image and chart are `service-gateway` (before: `service-mcp-gateway`), the umbrella chart is `fundus-gateway`, the API is at `/api/gateway/v1`, the console at `/gateway`, events are `gateway.*`, the configuration section is `products.gateway`, and environment variables start with `GATEWAY_`. The database schema is `gateway`, created by one new first migration: there is no upgrade from `service-mcp-gateway`, install it anew. Needs the platform 0.87 (`requiredPlatformVersion` `^0.87`), whose entry point is `service-proxy`; the chart value `networkPolicy.gatewayPodLabels` is now `networkPolicy.proxyPodLabels`. The versions continue above those of the platform's former image `service-gateway`.
