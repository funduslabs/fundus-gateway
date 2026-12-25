---
"@fundusstack/service-mcp-gateway": minor
---

Needs the platform 0.82 (`requiredPlatformVersion` `^0.82`): upgrade the platform first. Its gateway always passes on the `413` for a body that is too large; under load a client now and then got a `502` instead.
