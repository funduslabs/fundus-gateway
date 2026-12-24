---
"@fundusstack/service-mcp-gateway": minor
---

Needs the platform 0.78 (`requiredPlatformVersion` `^0.78`): upgrade the platform first. The Compose bundle and the chart run the platform 0.78.0 (`fundus-platform` 0.78.0: `service-platform` and `service-gateway` 0.78.0, `app-platform` 0.27.6), which measures its mail queue and can alert on it (`fundus-platform.service-platform.metrics.prometheusRule.enabled`); its SMTP mail service stays at 0.2.0.
