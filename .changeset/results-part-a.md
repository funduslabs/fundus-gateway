---
"@fundusstack/service-mcp-gateway": patch
---

The gateway's transactions roll back when their work returns an error instead of throwing one (FUN-261 part A). The base layer (permission checks, the relationship outbox, tenant snapshots) and the gateway and overview operations report failures as results. Every answer keeps its status and code.
