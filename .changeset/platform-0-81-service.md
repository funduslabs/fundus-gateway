---
"@fundusstack/service-mcp-gateway": minor
---

Needs the platform 0.81 (`requiredPlatformVersion` `^0.81`): upgrade the platform first. An operation of the API reads at most 1 MiB and answers a larger body with `413` `request_too_large`; the MCP endpoint keeps its own limit (`mcp.requestBodyLimit`).
