---
"@fundusstack/service-mcp-gateway": minor
---

The definition checks of a tenant pause while the platform reports the tenant suspended, marked for deletion or with the gateway disabled (`platform.tenant.updated`, `platform.product.disabled`), and resume, due at once, once the tenant is active and the gateway enabled again (`platform.product.enabled`). Nothing is deleted. Events that arrive late change nothing: the gateway keeps the latest state of each in the new table `lifecycle_tenant_state` (migration 0027), which the tenant purge deletes with the rest. Installations must add `platform.tenant.updated` to the `eventTypes` of the gateway's internal subscriber (`deploy/fundus.config.yaml` and the chart already do); without it a suspension does not pause the checks. This replaces the pause that followed the gateway's licence until licences were removed.
