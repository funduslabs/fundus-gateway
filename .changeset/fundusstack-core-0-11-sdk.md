---
"@fundusstack/mcp-gateway-sdk": minor
---

BREAKING: the SDK depends on `@fundusstack/core` 0.11 instead of 0.9, so the `IResult` and error codes it returns are those of core 0.11. It still reads the API with `@fundusstack/api-client` 0.3; a token function that throws one of core's two new codes (`break_glass_user_required`, `identity_provider_required`) fails as `unauthenticated`.
