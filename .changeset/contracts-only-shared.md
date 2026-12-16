---
"@fundusstack/mcp-gateway-contracts": minor
---

Breaking: the package exports only what other products and modules need: the events (`eventCatalogue`, `eventTypes`, `eventSchema` and their types), `permissions`, `spiceDbPermissionNameOf`, `slug` and the extension points. `manifest`, `manifestPath`, `mcpErrorCodes`, `schemaFragment`, `schemaTypes`, `objectPermissions` and `eventAudienceOf` are removed; the service keeps them itself. `eventSchema` still requires the audience of each event type. The package no longer depends on `@funduslabs/manifest`.
