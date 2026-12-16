---
"@fundusstack/service-mcp-gateway": minor
"@fundusstack/mcp-gateway-sdk": patch
---

**Breaking for installations without `keyManagement`:** people's OAuth tokens and the secrets of clients the gateway registers are encrypted with the data key of their tenant, like every stored secret, so connecting an account needs `keyManagement` (the Compose bundle and the chart configure it). Without it, `POST /v1/connection-authorizations` answers `409` `connections_unavailable` saying so.

`connections.encryptionKeys` is deprecated: it only decrypts tokens from before data keys. Every start moves them and the registered clients' secrets to the tenant's data key with the same binding and logs `connections moved to data keys`; nobody has to connect again. Remove the key ring once a start moves nothing. A database migration lets the start read which tenants have connections.

The SDK's generated types carry the new description of `connections_unavailable`.
