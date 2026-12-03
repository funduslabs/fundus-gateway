---
"@funduslabs/mcp-gateway-sdk": minor
---

Add "My connections" to `connections`: `list`/`page` (`GET /v1/connections`, `filter` `{ server? }`, sort `connectedAt`) and `revoke(id)` (`DELETE /v1/connections/{id}`), the `Connection` and `ConnectionFilter` types and the hook `useConnections`.
