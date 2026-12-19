---
"@fundusstack/service-mcp-gateway": patch
---

The shared OpenAPI components are kept in `openapi/components.json` and added to `/_openapi.json` by a middleware; the routes in `src/routes/_openapi/` that only carried them and answered `404` are gone. The document is unchanged.
