# Apps

Deployables of the Gateway. Private packages (`"private": true`) named
`@fundusstack/<folder>`, each built into its own container image
`ghcr.io/funduslabs/<folder>`:

- `module-gateway`: frontend, a module of the platform (`fundus_gateway`)
  loaded by the platform. No own login or administration.
- `service-gateway`: backend (API and MCP proxy) with its own schema
  (`gateway`) and database roles.

A further deployable changes the layout of this product and is agreed first.
