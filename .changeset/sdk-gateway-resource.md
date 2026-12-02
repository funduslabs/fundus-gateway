---
"@funduslabs/mcp-gateway-sdk": minor
---

Add the `gateway` resource: `gateway.provision({ idempotencyKey? })` provisions the gateway of the caller's tenant (`POST /v1/gateway`) and returns it (`Gateway`: `id`, the tenant id, and `createdAt`).
