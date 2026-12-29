---
"@fundusstack/service-gateway": patch
"@fundusstack/gateway-sdk": patch
---

Counting the tool calls at the gateway of another organization is answered with `404` like at one that does not exist, as every other operation does, instead of `403`.
