---
"@fundusstack/service-mcp-gateway": patch
---

Many first tool calls at once no longer block the gateway. A call reads its organisation's data key while it holds a database connection, and the key was read through the same connections, so with `database.poolSize` such calls at once every connection waited for another one and the replica answered nobody until a restart. The data keys now have two connections of their own per replica. A request that gets no connection within the new `database.connectionTimeout` (`10s`) fails with `503` `database_unavailable`, and the metric `db.client.connection.timeouts` counts it by pool.
