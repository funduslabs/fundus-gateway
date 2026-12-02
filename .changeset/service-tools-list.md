---
"@funduslabs/service-mcp-gateway": minor
---

Serve `tools/list` on the MCP endpoint: the approved, pinned definitions of a virtual server's tools from PostgreSQL under their namespaced names, only those the caller is admitted to (`tool#admit`), without blocked servers or tools awaiting re-approval, in pages of about 1 MiB of definitions (at least one tool each); a server whose definitions could not be checked for two intervals is left out and named in `_meta["io.github.funduslabs/unavailableServers"]` (ADR 0016). `server/discover` announces `tools`. Definition checks record `mcp_gateway.upstream.duration` per upstream server.
