---
"@fundusstack/service-mcp-gateway": minor
---

The chart limits the gateway's egress with the NetworkPolicy `<release>-fundus-mcp-gateway-egress`: DNS
(`networkPolicy.dnsTo`), the platform, the way out of the platform's gateway, the gateway's Valkey, the bundled
PostgreSQL and the rules of `networkPolicy.egress`. MCP servers and their authorization servers are reached only through
the way out. List an external PostgreSQL, Valkey, vault or OTLP collector in `networkPolicy.egress`.
