---
"@fundusstack/service-mcp-gateway": patch
---

A server registered shortly after the gateway was enabled can be approved at once. On a new installation the platform refuses the gateway's first relationship until it has read the gateway's manifest, and every later change of the organisation waited for the next retry, so approving the server answered `404` "The approval does not exist." A change now delivers the older one it waits for first, in the same order. An older one that is refused again keeps its attempts and its schedule.
