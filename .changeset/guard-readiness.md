---
"@fundusstack/service-mcp-gateway": patch
---

`/health/ready` waits for the address guard of upstream calls: the new check `upstream:protected-hosts` passes once every protected host (database, Valkey, platform, transit server, `upstream.protectedHosts`) has been resolved once. Before, a replica reported ready while the guard still refused every upstream call with `503` `upstream_guard_unavailable`, so a server registered right after a rollout failed. A protected host that never resolves keeps the replica not ready.
