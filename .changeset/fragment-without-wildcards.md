---
"@funduslabs/mcp-gateway-contracts": minor
---

The SpiceDB fragment no longer takes wildcard subjects, which the platform refuses: `approved`, `blocked` and `observed` of a server, tool or prompt are relations to the tenant's `mcp_gateway/gateway` and hold for everyone it admits (ADR 0001, amended on 2026-12-03). `mcp_gateway/server` gains the permission `observing`, which `tool#admit` reads instead of the relation `observed`.
