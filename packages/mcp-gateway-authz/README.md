# @fundusstack/mcp-gateway-authz

Internal package (not published) of the MCP Gateway: its SpiceDB schema
fragment and the names the service writes relationships and checks
permissions with. Only the service uses it; other products and modules see
the tenant-wide permissions in `@fundusstack/mcp-gateway-contracts`.

| Export                    | Purpose                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| `schemaFragment`          | The SpiceDB schema fragment, the manifest's `schema`                                               |
| `schemaTypes`             | Its object types: `mcp_gateway/gateway`, `…/server`, `…/tool`, `…/prompt`                          |
| `objectPermissions`       | Its per-object permissions, `mcp_gateway/<definition>#<permission>`                                |
| `spiceDbPermissionNameOf` | The SpiceDB name of a tenant-wide permission: `mcp-gateway.read_audit` is `mcp_gateway_read_audit` |

## SpiceDB schema fragment

`schemaFragment` declares `gateway` (person kill switch, `admitted`),
`server`, `tool` and `prompt`. Every definition has `relation tenant: tenant`
and every permission ends with `& tenant->member`; it passes
`schemaFragmentProblemOf` of `@fundusstack/authz`. `pnpm test:spicedb` composes
it with the platform's schema in a real SpiceDB (Testcontainers) and checks
the examples of the access model and its fail-closed cases. Virtual servers are no
SpiceDB object.
