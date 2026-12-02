---
"@funduslabs/service-mcp-gateway": minor
---

Configure the credential of a `secret_reference` or `dynamic_secret` server as a secret reference (`GET`/`PATCH /v1/servers/{id}/credentials`, `server#manage`), sent upstream as `Authorization: Bearer` or in a named header. The reference is resolved through `@funduslabs/secrets` providers from `secrets` of `fundus.config.yaml` (a `static` provider until Vault and Azure Key Vault are wired) for every discovery and definition check, never stored, logged or answered; a server waiting for its credential is discovered with it and waits for approval. Emits `mcp_gateway.server_credentials_changed` (ADR 0018).
