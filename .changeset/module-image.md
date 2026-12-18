---
"@fundusstack/module-mcp-gateway": minor
---

The console module ships as its own image, `module-mcp-gateway`. It serves the build as static files with
`@fundusstack/static-server`, over mutual TLS with the internal authority when the section `moduleMcpGateway` names
TLS files.
