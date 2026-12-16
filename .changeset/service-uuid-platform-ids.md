---
"@fundusstack/service-mcp-gateway": patch
---

A tenant-wide permission is checked from the result of the platform's authorisation API again, so a caller without it gets `403 permission_missing`. Applying the recommended permissions asks whether the grantees belong to the organisation with the gateway's own credential, as the platform requires for a question about another subject. An MCP request without a valid product JWT answers `data.reason` `unauthenticated` again instead of `internal`. The OpenAPI document gives the ids of users, service accounts and teams as UUIDs. The service uses `@fundusstack/pseudonymization` 0.5.1 and the secret providers 0.2.5, which build on `@fundusstack/secrets` 0.8 like the service, so a tenant's pseudonym keys can be decrypted with its data key.
