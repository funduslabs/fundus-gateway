---
"@fundusstack/service-mcp-gateway": minor
---

Logs, metrics and traces follow the platform's observability rules: no access log (the trace ID in `traceresponse` is the only correlation ID); log entries carry `service.name`, `service.version`, `traceId`, `spanId` and, inside a request, the caller's `sub`, `tenantId` and `act`; a caught error is logged with its name, code and stack trace only; every `msg` is fixed and single requests log at `debug`. **Breaking:** the metrics are renamed to `fundus.mcp-gateway.authz.duration` and `fundus.mcp-gateway.upstream.duration`, the upstream histogram no longer has the server's id as an attribute, and no response carries `X-Request-Id`. `GET /metrics` is served on `127.0.0.1:9464` without any configuration. Every round of the definition checker and the two sweepers, and every platform event the gateway handles, runs in a span of its own.
