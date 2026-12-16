---
"@fundusstack/mcp-gateway-sdk": minor
---

**Breaking:** the SDK builds on `@fundusstack/api-client` 0.2 and `@fundusstack/core` 0.5 from npm instead of `@funduslabs/api-client` and `@funduslabs/core` from GitHub Packages. Its errors are `FundusError`s of `@fundusstack/core`: check them with `isFundusError` of `@fundusstack/core` 0.5, or by `code` and `status`. The resources and their methods are unchanged.
