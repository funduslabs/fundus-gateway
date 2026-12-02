---
"@funduslabs/mcp-gateway-contracts": minor
---

Add the event type `mcp_gateway.gateway_provisioned` (empty `data`, an administrator as actor, audience `manage_servers`): the gateway emits it when a tenant's gateway is provisioned and its SpiceDB object `mcp_gateway/gateway:<tenantId>` is written.
