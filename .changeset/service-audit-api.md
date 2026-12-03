---
"@funduslabs/service-mcp-gateway": minor
---

Read and export the audit log with `mcp_gateway.read_audit`: `GET /v1/audit-records` with cursor paging, sorting by `startedAt` and filters by time range, decision, reason, outcome, virtual server, server, tool and principal; `GET /v1/audit-records/{id}` with the explanation of the decision ("why was this blocked?": the rule, the permission evaluated and the next step); and `GET /v1/audit-records/export`, which streams a time range as JSON lines of the records or of OCSF 1.10.0 API Activity events and emits `mcp_gateway.audit_records_exported`. Pseudonyms stay pseudonyms; the client and the trace id are never shown or exported (ADR 0030).
