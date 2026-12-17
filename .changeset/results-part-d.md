---
"@fundusstack/service-mcp-gateway": patch
---

The MCP endpoint, the platform events, the start, the readiness checks, the secrets and the background workers report their failures as results, and the temporary throwing bridges of the earlier parts are gone (FUN-261 part D). Only a route, a middleware file or the plugin throws, and a callback that a stack interface wants rejecting goes through `rejectedValueOf`. Every answer keeps its status and code, the MCP endpoint's JSON-RPC errors included.
