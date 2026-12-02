---
"@funduslabs/service-mcp-gateway": minor
---

Add the MCP endpoint `POST /mcp/{virtualServer}` (operation `callMcp`): MCP 2026-07-28 over Streamable HTTP with the protocol header checks, one JSON-RPC message per request, JSON or event-stream responses, the virtual server resolved by slug in the caller's tenant, `gateway#admitted` on every request and `server/discover`; refusals are JSON-RPC errors (ADR 0015). New setting `mcp.requestBodyLimit` (1 MiB).
