---
"@fundusstack/service-mcp-gateway": minor
---

The gateway ships as two images. The service is published as `ghcr.io/funduslabs/service-mcp-gateway` (formerly
`ghcr.io/funduslabs/fundus-mcp-gateway`), and the console module as `ghcr.io/funduslabs/module-mcp-gateway`. Each has
its own version, its own chart (`module-mcp-gateway`, a dependency of `fundus-mcp-gateway`) and its own Compose service
(`mcp-gateway-module`), over mutual TLS with the internal authority. The product's `module.url` is now the module's
Service: `https://<release>-module-mcp-gateway:8080` in the chart, `https://mcp-gateway-module:8080` in Compose. Add
`<release>-module-mcp-gateway` to `upstream.protectedHosts`. Compose needs a certificate for the module: run
`./generate-certificates.sh`.
