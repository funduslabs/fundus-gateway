---
"@funduslabs/service-mcp-gateway": minor
---

Add the catalog for business users: `GET /v1/catalog/virtual-servers` and `GET /v1/catalog/virtual-servers/{id}` show every holder of `mcp_gateway.use` the virtual servers with the tools of approved servers, their descriptions in English and German, and per tool whether the caller can use it now and why not, whether it needs a personal connection, with `filter[search]` and `filter[usable]` (ADR 0014). Templates may describe their tools in both languages with `toolDescriptions`.
