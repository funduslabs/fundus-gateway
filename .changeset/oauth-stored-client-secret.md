---
"@fundusstack/service-mcp-gateway": minor
"@fundusstack/mcp-gateway-sdk": minor
---

A pre-registered OAuth client's secret can be stored in the gateway instead of referenced in a vault: `PATCH /v1/servers/{id}/credentials` takes `oauth.clientSecret` (with `issuer` and `clientId`, instead of `clientSecretReference`). The gateway encrypts it with the data key of the tenant, bound to the tenant, issuer and client id, and never answers it; `oauth.clientSecretStored` says whether one is stored. Without `keyManagement` the gateway answers `409` `secret_storage_unavailable`. A new OAuth configuration without the secret removes it. The SDK sends `clientSecret` in `ServerOAuthChanges` and reads `clientSecretStored`, `false` from a gateway that answers none.
