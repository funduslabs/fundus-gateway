# Apps

Deployables of the MCP Gateway (naming in the
[conventions](https://github.com/funduslabs/fundus-stack/blob/main/docs/conventions.md)).
Private packages (`"private": true`) named `@fundusstack/<folder>`, built
together into one container image `fundus-mcp-gateway`:

- `module-mcp-gateway`: frontend, a module of the platform (`fundus_mcp_gateway`)
  loaded by the platform. No own login or administration.
- `service-mcp-gateway`: backend (API and MCP proxy) with its own schema
  (`mcp_gateway`) and database roles.

A further deployable changes the layout of this product and is agreed first.
