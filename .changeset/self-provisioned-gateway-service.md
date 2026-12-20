---
"@fundusstack/service-mcp-gateway": minor
---

The gateway provisions itself for a tenant when the platform enables it (`platform.product.enabled`), with the gateway as the actor of `mcp-gateway.gateway.provisioned`, so the owner of a new installation registers servers after the first sign-in without calling `POST /v1/gateway`. Every Valkey key now starts with `mcp-gateway:`, so the gateway can share the installation's Valkey with an ACL user limited to `~mcp-gateway:*`; `Idempotency-Key` records written before the upgrade are no longer found. The Compose bundle drops `mcp-gateway-valkey` for that shared Valkey: add `PLATFORM_VALKEY_PASSWORD` to an existing `.env` (`openssl rand -hex 24`).
