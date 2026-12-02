---
"@funduslabs/service-mcp-gateway": minor
"@funduslabs/mcp-gateway-sdk": minor
---

Blocking or unblocking a server takes an optional `reason` (`PATCH /v1/servers/{id}` with `status` and `reason`), which the server keeps as the new attribute `statusReason` until its status changes otherwise. The events carry no reason.
