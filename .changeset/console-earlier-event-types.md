---
"@fundusstack/module-mcp-gateway": patch
---

The console keeps refetching on the gateway's events from fundus-platform 0.2, which forwards them under their earlier types (`mcp_gateway.*`), now that the contracts no longer export `eventPrefix`.
