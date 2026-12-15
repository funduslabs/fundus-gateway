---
"@fundusstack/mcp-gateway-contracts": minor
"@fundusstack/mcp-gateway-sdk": minor
"@fundusstack/service-mcp-gateway": minor
---

Every operation lies below `/api/mcp-gateway/v1/` or `/.well-known/` (§ 8.2), in the service as at the tenant origin. A request the proxy of `fundus-platform` 0.2 forwards without the prefix (`/v1/…`) gets it back before routing, so both that platform and `service-gateway` reach the same routes. **Breaking:** the MCP endpoint is `/api/mcp-gateway/v1/mcp/{id}` (the virtual server's slug; the manifest's `oauthResources` is `/v1/mcp/{id}`), and the platform delivers its events to `/api/mcp-gateway/v1/webhooks/platform`. The service publishes its OpenAPI document at `/.well-known/fundus-openapi/v1`. The SDK calls the full paths against the tenant origin. `openapi:check` also fails on a path outside the prefix and on a path parameter other than `{id}` or `{<type>Id}`; health, version and the manifest stay at their paths until FUN-250 and FUN-181 move the stack's contract.
