---
"@fundusstack/service-mcp-gateway": minor
---

Health and version moved below the API and answer JSON:API, as every service of the stack (`@fundusstack/server` 0.18):
`GET /api/mcp-gateway/v1/health/live` and `…/health/ready` answer the resource `health-checks` `live` and `ready`
(`status`, `checks`), a failing readiness check is `503` with one error `unavailable` per check and every check in
`meta.checks`, and `GET /api/mcp-gateway/v1/version` answers the resource `versions` (`name`, `version`,
`apiVersions`). `/health/live`, `/health/ready` and `/version` are gone: the image's health check, the chart's probes and
`helm test` use the new paths; point your own probes there.
