---
"@fundusstack/service-mcp-gateway": patch
---

The service's image no longer holds or serves the console module below `/module/`: the image `module-mcp-gateway`
serves it, and `module.url` names that image's Service.
