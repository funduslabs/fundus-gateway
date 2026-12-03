---
"@funduslabs/service-mcp-gateway": patch
---

Approving a server or tool and stopping a server or tool write their relationship to the tenant's gateway instead of the wildcard subjects `user:*` and `service_account:*`, which the platform refuses, so on a real platform the approval reaches SpiceDB and the tools can be granted and listed (FUN-88, FUN-107). Migration 0018 sets aside every relationship write still pending, queues pending revocations and kill switch releases again first, and then every relationship the gateway writes from what PostgreSQL holds (the gateway's, servers' and tools' links, approvals, kill switches, observe mode and grants).
