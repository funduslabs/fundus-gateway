---
"@fundusstack/service-mcp-gateway": minor
---

**Breaking:** the gateway runs on the `@fundusstack` stack (`@fundusstack/server` 0.11, `@fundusstack/platform-sdk` 0.12, `@fundusstack/secrets` 0.8, …) and needs a platform that issues RFC 9068 JWTs, which it verifies against the tenant origin the platform proxy forwards. Licences are gone: whether a tenant has the gateway is the platform's data. An existing database must be created anew, for the new pseudonym keys and because outbox ids are UUIDs now.

- `keyManagement` is required. `audit.pseudonymKeys` is removed: the gateway generates a pseudonym key per tenant and stores it encrypted with the tenant's data key.
- The webhook takes the platform's plain event envelope and handles `platform.user.deleted`, `platform.user.deactivated`, `platform.tenant.purge_due` and `platform.product.purge_due`; subscribe the gateway to `platform.user.*`, `platform.tenant.purge_due` and `platform.product.*`. The `license.*` events are no longer handled, and nothing pauses the definition checks.
- `/fundus-manifest.json` is removed; the platform reads `/.well-known/fundus-manifest`.
- The platform's ids are UUIDv7.
