---
"@funduslabs/service-mcp-gateway": minor
---

Observe mode per server (ADR 0001 §7, ADR 0026): `PATCH /v1/servers/{id}` with `observed` on its own (`mcp_gateway/server#approve`) writes `server#observed` and emits `mcp_gateway.server_observe_mode_changed`. Ungranted calls of an observed server go through and are recorded as would-be denials, while approval and every kill switch stay enforced. Switching back to enforcing denies the next call at once, because the call path, `tools/list`, the catalog and the permission check also ask PostgreSQL. `GET /v1/would-be-denials` (`mcp_gateway.read_audit`) counts what enforcement would have blocked in a time range, per tool or server. Migration `0013_observe_mode` adds `servers_server.observed` and a partial index on `audit_record`.
