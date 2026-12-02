---
"@funduslabs/mcp-gateway-sdk": patch
---

The generated OpenAPI types include the MCP endpoint `POST /mcp/{virtualServer}` (`callMcp`) and its JSON-RPC schemas; the client has no method for it, since MCP clients speak the protocol themselves.
