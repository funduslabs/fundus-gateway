---
"@fundusstack/service-gateway": minor
"@fundusstack/gateway-sdk": minor
---

A service of the installation can ask how many successful, failed and blocked tool calls the users it names made on a finished day (`POST /v1/gateways/{id}/count-tool-calls`, `audit.countToolCalls` in the SDK). A day has no totals when fewer than five of them made calls or almost all calls are of one, and it is answered for one list of users only. No person can hold the permission.
