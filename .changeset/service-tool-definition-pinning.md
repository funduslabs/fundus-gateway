---
"@funduslabs/service-mcp-gateway": minor
---

Pin every tool definition by a hash and re-approve changes per tool (ADR 0013): approving a server pins its tools' definitions; a periodic check (`definitionChecks`, every 5 minutes by default) lists the tools of every approved or blocked server again and withholds a changed or added tool until its own approval request (`subjectType: tools`, with the diff of its definition) is approved, while the rest of the server keeps working. A removed tool is deleted with its relationships. Emits `mcp_gateway.tool_definition_changed`, `mcp_gateway.tool_approved` and `mcp_gateway.tool_rejected`; tools show their `status`, `definitionHash` and `approvedDefinitionHash`.
