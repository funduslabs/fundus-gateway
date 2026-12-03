---
"@funduslabs/service-mcp-gateway": patch
---

The console loads again on `fundus-platform` 0.2.2, which the bundle and the Helm chart run. That platform shares `@funduslabs/module-sdk` 0.3.0 as a singleton, while the console was built against 0.2.0 and required `^0.2.0`, so every console page answered "MCP Gateway is unavailable". The console is now built against 0.3.0, so its pages need `fundus-platform` 0.2.2 or later; the API and the MCP endpoint are unchanged.
