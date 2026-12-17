---
"@fundusstack/service-mcp-gateway": minor
---

**Breaking:** the manifest requires platform `^0.23`. The platform reads the range as npm reads a caret range, so `^0.15` made `service-platform` 0.23.0 mark the gateway incompatible; the gateway's deployments run and are tested with the platform 0.23.0 (`service-platform`, `service-gateway` and `app-platform` 0.13.0).
