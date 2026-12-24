---
"@fundusstack/service-mcp-gateway": minor
---

Needs the platform 0.79 (`requiredPlatformVersion` `^0.79`): upgrade the platform first, best to 0.79.1. The platform 0.79.0 can block when many requests arrive at once, and its console does not load this gateway's console module, which is built for 0.79.1. The Compose bundle and the chart run the platform 0.79.1 (`fundus-platform` 0.79.1: `service-platform` and `service-gateway` 0.79.1, `app-platform` 0.27.8 and the SMTP mail service `service-smtp-mail` 0.2.1).
