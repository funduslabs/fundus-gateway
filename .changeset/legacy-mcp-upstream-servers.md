---
"@fundusstack/service-mcp-gateway": minor
"@fundusstack/mcp-gateway-sdk": patch
---

The gateway reaches upstream servers that speak a legacy MCP version, 2025-03-26 to 2025-11-25, as the backward compatibility rules of Streamable HTTP 2026-07-28 describe. Every server is asked in 2026-07-28 first. A server that refuses with a `400` that is not an error of 2026-07-28 gets an `initialize` handshake, and the gateway keeps talking to it in a session per tenant, server and credential. Such servers can now be registered, discovered and called through virtual servers; before, their registration failed with `discovery_failed`. `createServer` describes the supported versions.
