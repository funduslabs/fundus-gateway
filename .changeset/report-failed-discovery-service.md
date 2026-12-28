---
"@fundusstack/service-gateway": patch
"@fundusstack/gateway-sdk": patch
---

A server that waits for its registering person's connection (`connect_account`) and then refuses to list its tools with the new token no longer fails silently: the callback returns to My connections with `connected=<serverId>&discovery=<code>`, and the gateway logs the warning `pending discovery after connecting failed` with the server, the reason and the upstream JSON-RPC error code or HTTP status. The connection stays and the server keeps waiting, as before.
