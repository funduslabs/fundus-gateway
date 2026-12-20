---
"@fundusstack/service-mcp-gateway": minor
---

Needs the platform 0.61 (`requiredPlatformVersion` `^0.61`): upgrade the platform first. Runs on the @fundusstack packages of that release (core 0.12, server 0.27, secrets 0.12, platform-sdk 0.33, testing 0.33). The gateway requests its token for the secret provider with the provider's own audience (`SECRET_PROVIDER_AUDIENCE`), which a provider of the 0.12 contract requires. The Compose bundle and the chart run the platform 0.61.0 (app-platform 0.23.2).
