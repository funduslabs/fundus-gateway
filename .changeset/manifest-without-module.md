---
"@fundusstack/service-mcp-gateway": minor
"@fundusstack/mcp-gateway-sdk": patch
---

The manifest at `/.well-known/fundus-manifest` no longer has `version`, `module`, `navigation` or `slots`: the platform loads the console's pages and navigation from its module configuration. The image serves the console's build below `/module/` instead of `/module/<version>/`, so the platform's module address of the gateway is `<gateway origin>/module`. The types of `getManifest` in the SDK follow.
