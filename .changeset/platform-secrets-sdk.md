---
"@fundusstack/mcp-gateway-sdk": minor
---

`servers.updateCredentials` takes only the reference of a platform secret (`secret://<folder>/<NAME>`). Breaking: `secret`, `oauth.clientSecret`, `isSecretStored`, `oauth.isClientSecretStored` and the credential mode `stored_secret` are gone.
