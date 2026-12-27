# @fundusstack/mcp-gateway-authz

Internal package (not published) of the MCP Gateway: its SpiceDB schema
fragment and the names the service writes relationships and checks
permissions with. Only the service uses it; other products and modules see
the tenant-wide permissions, and their SpiceDB names
(`spiceDbPermissionNameOf`), in `@fundusstack/mcp-gateway-contracts`.
`src/` holds `constants/`; `pnpm build` bundles it with tsdown into `dist/`.

| Export               | Purpose                                                                   |
| -------------------- | ------------------------------------------------------------------------- |
| `schemaFragment`     | The SpiceDB schema fragment, the manifest's `schema`                      |
| `SCHEMA_TYPES`       | Its object types: `mcp_gateway/gateway`, `…/server`, `…/tool`, `…/prompt` |
| `OBJECT_PERMISSIONS` | Its per-object permissions, `mcp_gateway/<definition>#<permission>`       |

## SpiceDB schema fragment

`schemaFragment` declares `gateway` (person kill switch, `admitted`),
`server`, `tool` and `prompt`. Every definition has `relation tenant: tenant`
and every permission ends with `& tenant->member`. Virtual servers are no
SpiceDB object.

## Tests

`pnpm test` runs Vitest from `test/` against the package by its name: the
fragment passes `schemaFragmentProblemOf` of `@fundusstack/server-sdk/spicedb`, and its
definitions and permissions carry the names of `SCHEMA_TYPES` and
`OBJECT_PERMISSIONS`. A package test reaches no network, so the fragment's
behaviour in a real SpiceDB is checked by the service's features: there the
platform composes it with its own schema, and the scenarios of the access
model and its fail-closed cases go through the public API
(`apps/service-mcp-gateway/features/`).
