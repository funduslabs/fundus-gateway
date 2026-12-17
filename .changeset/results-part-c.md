---
"@fundusstack/service-mcp-gateway": patch
---

The servers, approvals, re-identifications, catalog, templates and `GET /v1/me` operations report failures as results (FUN-261 part C). Every answer keeps its status and code. An invalid catalog template still stops the start.
