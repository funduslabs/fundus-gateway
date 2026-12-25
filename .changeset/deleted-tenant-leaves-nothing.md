---
"@fundusstack/service-mcp-gateway": patch
"@fundusstack/mcp-gateway-contracts": patch
---

A deleted tenant leaves nothing behind for good (`FUN-554`). The gateway no longer sends `mcp-gateway.tenant_data.purged` for a tenant that is deleted itself: the platform takes no event of such a tenant, so every one was given up after ten attempts and stayed in the outbox. The final deletion now deletes the tenant's outbox too. When only the gateway's data of a tenant is deleted, the event is sent as before.

Handled platform events are forgotten after 30 days also for a deleted tenant, together with what earlier versions left in its outbox. `durations.lifecycleSweep` (1 hour) sets how often.
