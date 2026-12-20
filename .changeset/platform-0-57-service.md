---
"@fundusstack/service-mcp-gateway": minor
---

BREAKING: the gateway runs on the platform 0.57 (`requiredPlatformVersion` `^0.57`). The Compose bundle and the Helm chart pin `service-platform` and `service-gateway` 0.57.0 and `app-platform` 0.16.6 by digest, and the chart depends on `fundus-platform` 0.57.0.

When you upgrade, apply the platform's renamed and moved configuration keys, or the platform does not start:

- `webhooks.allowHttp` → `webhooks.isHttpAllowed`.
- The same applies to `http.validateResponses` → `http.shouldValidateResponses`, `oauth.jwksUri.allowHttp` → `oauth.jwksUri.isHttpAllowed` and `oauth.jwksUri.allowPrivateNetworks` → `oauth.jwksUri.canReachPrivateNetworks`.
- The platform's request limits move to its gateway: `platform.rateLimits.requestsPerClient` → `gateway.rateLimits.perClient`, `platform.durations.rateLimitWindow` → `gateway.durations.rateLimitWindow`, and `platform.products[].rateLimits` → `gateway.rateLimits.services.<slug>`.
- The way out's `blockPrivateNetworks` → `shouldBlockPrivateNetworks`.
- The platform's health checks moved to `/api/platform/v1/health/{live,ready}`.
