---
"@funduslabs/service-mcp-gateway": minor
"@funduslabs/module-mcp-gateway": minor
---

"My connections" (ADR 0028): `GET /v1/connections` lists the caller's own connections to target systems with their server, `status` (`active`, or `broken` when the person has to connect again), when they connected and when the gateway last sent the token (`lastUsedAt`, new column `connections_connection.last_used_at`), never a token. `DELETE /v1/connections/{id}` revokes one: the grant is revoked at the target where it offers revocation (RFC 7009), the encrypted tokens are deleted also when the target does not answer, and `mcp_gateway.connection_revoked` names the person by pseudonym; the next call is refused with the link to connect again. Another person's connection is `404`. The console's "My connections" page lists the connections, revokes them after a confirmation and connects a broken one again.
