---
"@funduslabs/service-mcp-gateway": minor
---

Add `GET /v1/catalog/virtual-servers/{id}/client-setup` (`getClientSetup`): for every virtual server of the catalog, its MCP URL at the tenant origin and ready configuration for Claude, Cursor, VS Code and other MCP clients, with a command and an install link where the client has one, and no secret (ADR 0021).
