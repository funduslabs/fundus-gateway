# Apps

Deployables of the MCP Gateway (ADR G-0008, naming in the
[conventions](https://github.com/funduslabs/fundusstack/blob/main/docs/conventions.md)).
Private packages (`"private": true`) named `@fundusstack/<folder>`, shipped as
container images `fundus-<folder>`:

- `module-mcp-gateway`: frontend, a Module Federation remote (`fundus_mcp_gateway`)
  loaded by the platform. No own login or administration.
- `service-mcp-gateway`: backend with its own database (`fundus_mcp_gateway`).
- `service-mcp-gateway-<part>`: further backend parts, e.g. `service-mcp-gateway-proxy`.
