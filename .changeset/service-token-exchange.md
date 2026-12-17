---
"@fundusstack/service-mcp-gateway": minor
---

The gateway no longer sends the JWT it received to the platform (policy § 9.7). For the caller of a request it exchanges that JWT for one of the platform (`token-exchange`) and reuses the exchanged token for the same tenant and principal until shortly before it expires; decisions are never cached. Its own work (events, relationships, deletions, questions about other subjects) uses client credentials of its service account. `platform.tenancy` is gone: the same configuration serves one tenant or many, and a JWT is accepted only from the issuer of the tenant origin the request came through. A static secret without `tenantIds` serves every tenant; a Vault or Key Vault that names several tenants still needs `{tenantId}` in its prefix, and `tenants: "*"` shares its secrets with every tenant on purpose. Remove `platform.tenancy` from `fundus.config.yaml`; it is ignored.
