---
"@funduslabs/mcp-gateway-sdk": minor
---

Add `connections.authorize(serverId)` (`POST /v1/connection-authorizations`) to start connecting the caller's account to the target system of an `oauth_per_person` server, and the OAuth configuration of such a server to `servers.credentials` and `servers.updateCredentials` (`{ oauth: { issuer?, clientId?, clientSecretReference?, tokenEndpointAuthMethod?, scopes? } | null }`, `oauth.redirectUri` to register).
