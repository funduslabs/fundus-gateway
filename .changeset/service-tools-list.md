---
"@funduslabs/service-mcp-gateway": minor
---

Serve `tools/list` on the MCP endpoint: the approved, pinned definitions of a virtual server's tools from PostgreSQL under their namespaced names, without blocked servers or tools awaiting re-approval; a server whose definitions could not be checked for two intervals is left out and named in `_meta["io.github.funduslabs/unavailableServers"]` (ADR 0016). `server/discover` announces `tools`. Definition checks record `mcp.client.operation.duration` per upstream server.
