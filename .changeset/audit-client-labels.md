---
"@fundusstack/service-mcp-gateway": minor
"@fundusstack/mcp-gateway-sdk": minor
"@fundusstack/module-mcp-gateway": minor
---

The audit log tells MCP clients apart by a pseudonymous label (FUN-187). Every client of a tenant gets a stable label, `Client 1`, `Client 2`, …, in the order it first appeared (table `audit_client`; the migration numbers the clients of the records written so far). Audit records carry it as `client` in the list, the detail and the JSON export, the list and the export filter by it with `filter[client]`, and the OCSF export names it as `src_endpoint.name` (`none` without a client) instead of the constant `mcp-client`. The client's id and registered name stay hidden: the reveal of a re-identification answers the label with them (`meta.identity.clients[].client`). The SDK types and checks `client` and filters by it; the console shows the client in the table and the details and filters by its label.
