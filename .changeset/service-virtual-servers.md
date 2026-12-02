---
"@funduslabs/service-mcp-gateway": minor
---

Add virtual servers, which bundle tools of several approved servers under one MCP URL: `POST`, `GET`, `PATCH` and `DELETE /v1/virtual-servers`, the tables `virtual_servers_server` and `virtual_servers_tool`, and the events `mcp_gateway.virtual_server_created`, `_updated` and `_deleted` (ADR 0012).
