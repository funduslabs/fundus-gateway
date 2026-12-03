---
"@funduslabs/service-mcp-gateway": minor
---

The opt-in catalog template `microsoft-365` for Microsoft's Work IQ MCP server (`docs/templates/microsoft-365.json`, listed in `templates.files`): per-person OAuth with a pre-registered Entra app at the tenant's authority (the registration asks for the tenant ID), recommended read and write permissions, and English and German descriptions of the server and its tools (docs/templates/microsoft-365.md). A template's fixed OAuth issuer may now have variables of its own (ADR 0010 §2).
