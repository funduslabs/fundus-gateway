---
"@funduslabs/mcp-gateway-contracts": minor
---

**Breaking:** remove the eight call event types `mcp_gateway.tool_called`, `mcp_gateway.tool_denied`, `mcp_gateway.prompt_retrieved`, `mcp_gateway.prompt_denied`, `mcp_gateway.resource_read`, `mcp_gateway.resource_denied`, `mcp_gateway.completion_requested` and `mcp_gateway.completion_denied`, with their `data` schemas, from `eventCatalogue`, `eventSchema`, `eventTypes`, `McpGatewayEventType` and the manifest. A call changes nothing, so it is no event: it goes only to the audit log, which a SIEM imports as a JSON or OCSF export. Only changes of state are events. A consumer that names one of these types no longer compiles; drop it.
