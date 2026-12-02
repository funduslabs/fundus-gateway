---
"@funduslabs/service-mcp-gateway": minor
---

Stop a server, a tool or a person at once with a kill switch: `POST /v1/kill-switches`, `GET /v1/kill-switches`, `GET /v1/kill-switches/{id}` and `POST /v1/kill-switches/{id}/release`, each with a reason, and the table `kill_switches_switch`; the trigger and the release answer once SpiceDB applied them, and `tools/call`, `tools/list` and the catalog refuse or leave out a stopped tool or server from PostgreSQL, with `-31003` `stopped` (ADR 0021).
