---
"@fundusstack/gateway-sdk": minor
---

The package now holds the contracts of the gateway and replaces `@fundusstack/gateway-contracts`: import the events, permissions, slug, demo features and tour from `@fundusstack/gateway-sdk/contracts`, and `serverTabs` from `@fundusstack/gateway-sdk/extension-points`. Nothing they export changed. The optional peer dependency `@fundusstack/module-sdk` accepts every version from 0.87 below 1.0. The package is no longer published to npm.
