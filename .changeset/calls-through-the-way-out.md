---
"@fundusstack/service-mcp-gateway": minor
---

The gateway connects to no URL a tenant entered. Every request to an MCP server (discovery, definition checks,
`tools/call` with its streamed answer) and to the authorization server of a target system goes through the way out of
the platform's gateway, with the gateway's JWT for the tenant (`audience=gateway`). The way out refuses loopback,
metadata, cluster and blocked addresses and presents the tenant's client certificate to a server that asks for one, so
servers that require mutual TLS can be registered. The new required setting `wayOut.url` names it:
`https://<release>-service-gateway-way-out:3001` in the chart, `https://gateway:3001` in Compose. The gateway's own
address guard is gone: remove `upstream.protectedHosts`, `upstream.allowLoopback`, `upstream.addressRefresh`,
`upstream.nat64Prefixes` and `connections.allowedHosts`; `/health/ready` no longer reports `upstream:protected-hosts`,
and the chart no longer renders the headless Services `<release>-fundus-mcp-gateway-replicas` and
`-platform-replicas`. A refused address is still `upstream_address_forbidden` (`server_url_refused` at registration) and
`oauth_url_forbidden`; a way out that cannot be reached is `503` `upstream_guard_unavailable`. In Compose the MCP
gateway's networks are `internal`.
