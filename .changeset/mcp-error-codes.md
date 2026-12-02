---
"@funduslabs/mcp-gateway-contracts": minor
---

Add `mcpErrorCodes`, the JSON-RPC error codes of the MCP endpoint (ADR 0015). The gateway's refusals move out of the JSON-RPC reserved range, which MCP 2026-07-28 forbids for new codes: `-31001` permission missing, `-31002` awaiting approval, `-31003` stopped, `-31004` connection missing, `-31005` upstream unavailable or server unchecked, `-31006` response too large, `-31007` input refused. The call events' `errorCode` follows them.
