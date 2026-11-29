# Apps

Deployables of the MCP Gateway (ADR G-0008, naming in the
[conventions](https://github.com/funduslabs/fundusstack/blob/main/docs/conventions.md)).
Private packages (`"private": true`) named `@fundusstack/<folder>`, built
together into one container image `fundus-mcp-gateway` (ADR G-0011):

- `module-mcp-gateway`: frontend, a Module Federation remote (`fundus_mcp_gateway`)
  loaded by the platform. No own login or administration.
- `service-mcp-gateway`: backend (API and MCP proxy) with its own schema
  (`mcp_gateway`) and database roles.

A further deployable needs a local ADR first (ADR G-0011 §2.1).
