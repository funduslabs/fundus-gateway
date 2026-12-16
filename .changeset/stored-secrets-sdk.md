---
"@fundusstack/mcp-gateway-sdk": minor
---

`servers.updateCredentials` stores the secret of a `stored_secret` server (`{ secret, injection }`, `{ secret: null }` removes it), and `ServerCredentials` has `secretStored`. An answer of a gateway without stored secrets reads as `secretStored: false`.
