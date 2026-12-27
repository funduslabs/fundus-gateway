---
"@fundusstack/module-gateway": minor
---

**Breaking.** The console module of the Fundus Gateway is now `module-gateway` (before: `module-mcp-gateway`): image, chart and the configuration section `moduleGateway`. Its pages are below `/gateway`. The chart value `networkPolicy.gatewayPodLabels` is now `networkPolicy.proxyPodLabels`. Needs the platform 0.87.
