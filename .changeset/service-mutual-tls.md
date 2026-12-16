---
"@fundusstack/service-mcp-gateway": minor
---

The gateway serves mutual TLS with `http.tls` (`tlsFilesSchema` of `@fundusstack/mtls`), as the current platform reaches every product origin over mutual TLS only: HTTPS only, and `403` `forbidden` for a request without a client certificate of the internal authority, except the health checks and the platform's signed deliveries. With `platform.internalUrl` (which needs `http.tls`) every call to the platform, the JWKS, the token endpoint, the outbox and the confirmation of deletions included, goes to the platform's internal address with the same certificate. Without `http.tls` the gateway serves plain HTTP as before.
