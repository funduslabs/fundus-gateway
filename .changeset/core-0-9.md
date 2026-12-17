---
"@fundusstack/mcp-gateway-sdk": patch
---

Builds on `@fundusstack/core` 0.9, whose error code registry answers `reidentification_not_approved` with `409`, `secret_provider_missing` with `422` and `oauth_url_forbidden` with `502`, as the gateway documents them.
