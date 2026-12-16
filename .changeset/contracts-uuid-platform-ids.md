---
"@fundusstack/mcp-gateway-contracts": minor
---

`eventSchema` takes the platform's ids as UUIDv7: the id of a `user` or `service_account` actor and the `subjectId` of `mcp-gateway.permission.granted` and `mcp-gateway.permission.revoked` are UUIDv7 instead of `usr_…`, `sac_…` and `tea_…`, and an audience entry's `resource` may name a tenant by its UUID (`tenant:<uuid>`). Pseudonyms stay `psn_…`.
