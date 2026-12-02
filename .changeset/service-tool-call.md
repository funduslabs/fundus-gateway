---
"@funduslabs/service-mcp-gateway": minor
---

Serve `tools/call` on the MCP endpoint (ADR 0017): the exposed name is resolved through the virtual server's stored mapping, unavailable tools are refused (`-32602`, `-31002`, `-31003`, `-31005`), `tool#admit` is enforced (`-31001`), `Mcp-Param-*` headers and arguments are checked against the pinned input schema, and the call is forwarded through the upstream client with its timeout, size limit, progress token and trace. A forwarded call always answers as an event stream with keep-alive comments and relayed progress; a client that goes away cancels the upstream request; upstream failures are mapped to `-31004` to `-31007`. Seams for credentials and the audit record follow in their own work. New setting `mcp.streamHeartbeat` (15 s); new runtime dependency `ajv`.
