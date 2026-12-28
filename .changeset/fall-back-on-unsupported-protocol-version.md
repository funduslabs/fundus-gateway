---
"@fundusstack/service-gateway": patch
---

An upstream server that refuses MCP 2026-07-28 with `-32022` (unsupported protocol version), with any HTTP status, is now asked to `initialize` with an earlier version instead of failing with `upstream_rpc_error`. Slack's MCP server answers this way, so its tools could not be discovered.
