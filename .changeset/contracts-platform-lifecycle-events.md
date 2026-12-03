---
"@funduslabs/mcp-gateway-contracts": minor
"@funduslabs/service-mcp-gateway": minor
---

The gateway handles the platform's lifecycle events (ADR 0032): `POST /webhooks/platform` receives signed Standard Webhooks (`platform.webhookSecret`), idempotent by `webhook-id`, for tenants that hold the gateway's license. `user.deleted` erases the person (grants revoked, kill switches ended, connections revoked at the target, open re-identifications closed, pseudonym mapping forgotten), `user.deactivated` revokes the person's connections, `license.*` pauses or resumes the tenant's definition checks with its license's access, and `license.data_purge_due` purges the tenant's data once the platform confirms it is due, refusing its requests meanwhile (`503` `tenant_purging`). New event types `mcp_gateway.person_erased`, `mcp_gateway.background_work_paused` and `mcp_gateway.background_work_resumed`.
