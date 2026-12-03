---
"@funduslabs/service-mcp-gateway": patch
---

Approving a server or tool and stopping a server or tool write their relationship to the tenant's gateway instead of the wildcard subjects `user:*` and `service_account:*`, which the platform refuses, so on a real platform the approval reaches SpiceDB and the tools can be granted and listed (FUN-88, FUN-107). Migration 0018 queues again what PostgreSQL holds (the servers' and tools' links, approvals, kill switches and grants) and sets aside refused relationship writes that are still pending.
