---
"@fundusstack/service-mcp-gateway": minor
---

The gateway calls an `https` secret provider over mutual TLS with the certificate of `http.tls`, as it does the
platform's internal address. In an installation with mutual TLS between its services (Fundus Cloud) the provider
refused every `vault://` reference with `403` before, because the gateway presented no client certificate. Needs
`@fundusstack/secrets` 0.13.
