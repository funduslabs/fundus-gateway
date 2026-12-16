---
"@fundusstack/service-mcp-gateway": patch
---

Stored secrets use `@fundusstack/secrets` 0.7, whose functions return results instead of throwing. A failure still answers with the same error code; its status now comes from the error code registry.
