---
"@fundusstack/mcp-gateway-sdk": minor
---

The SDK depends on `@fundusstack/platform-sdk` 0.85.0 in place of `@fundusstack/api-client` and `@fundusstack/core`, which are no longer published. Import `IResult` and the other basics from `@fundusstack/platform-sdk/core`, and `IApiError` from `@fundusstack/platform-sdk/api`. What the SDK itself exports is the same.
