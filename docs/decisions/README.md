# Architecture decisions

Decisions about this product. Decisions that apply to more than one
repository (tooling, license, repository model) are global ADRs (`G-NNNN`) in
the [workspace repository](https://github.com/funduslabs/workspace/blob/main/docs/decisions/README.md);
shared package contracts are local ADRs of
[fundusstack](https://github.com/funduslabs/fundusstack/tree/main/docs/decisions).
Number ADRs sequentially: `NNNN-<kebab-title>.md` with Status, Date,
Context, Decision, Consequences, Alternatives considered.

| #                                                                    | Decision                                                                         | Status   |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------- |
| [0001](./0001-access-model-and-spicedb-schema.md)                    | Access model and SpiceDB schema fragment                                         | accepted |
| [0002](./0002-mcp-proxy-design.md)                                   | MCP proxy design                                                                 | accepted |
| [0003](./0003-audit-record-pseudonymisation-and-reidentification.md) | Audit record, pseudonymisation and re-identification                             | accepted |
| [0004](./0004-call-path-capacity-and-event-delivery.md)              | Call path capacity and event delivery                                            | proposed |
| [0005](./0005-upstream-client-package-and-address-guard.md)          | Upstream client package and address guard                                        | accepted |
| [0006](./0006-data-layer-and-outbox.md)                              | Data layer, tenant isolation and outbox                                          | accepted |
| [0007](./0007-gateway-image-and-open-source-bundle.md)               | The image fundus-mcp-gateway and the open-source bundle                          | accepted |
| [0008](./0008-server-registration-and-tool-discovery.md)             | Server registration and the first tool discovery                                 | accepted |
| [0009](./0009-server-approval-and-status.md)                         | Server approval and server status                                                | accepted |
| [0010](./0010-catalog-templates.md)                                  | Catalog templates                                                                | accepted |
| [0011](./0011-tool-permissions-as-grant-records.md)                  | Tool permissions as grant records                                                | accepted |
| [0012](./0012-virtual-servers.md)                                    | Virtual servers                                                                  | accepted |
| [0013](./0013-tool-definition-pinning.md)                            | Tool definition pinning and re-approval per tool                                 | accepted |
| [0014](./0014-catalog-api.md)                                        | Catalog API for business users                                                   | accepted |
| [0015](./0015-mcp-endpoint.md)                                       | The MCP endpoint and its conformance to MCP 2026-07-28                           | accepted |
| [0016](./0016-tools-list.md)                                         | `tools/list` of a virtual server                                                 | accepted |
| [0017](./0017-tool-call-forwarding.md)                               | Forwarding `tools/call` to the upstream server                                   | accepted |
| [0018](./0018-helm-chart.md)                                         | The Helm chart fundus-mcp-gateway                                                | accepted |
| [0019](./0019-server-credentials.md)                                 | Server credentials and secret references                                         | accepted |
| [0020](./0020-call-path-authorisation.md)                            | Authorisation in the call path                                                   | accepted |
| [0021](./0021-client-setup-and-sign-in-end-to-end.md)                | Client setup of a virtual server and the end-to-end sign-in                      | accepted |
| [0022](./0022-audit-write-path.md)                                   | The audit write path of a tool call                                              | accepted |
| [0023](./0023-kill-switch.md)                                        | The kill switch                                                                  | accepted |
| [0024](./0024-call-path-benchmark-in-ci.md)                          | The benchmark of the call path in CI, and the gap to the target                  | accepted |
| [0025](./0025-oauth-per-person-connections.md)                       | OAuth per person: connections to target systems                                  | accepted |
| [0026](./0026-observe-mode.md)                                       | Observe mode                                                                     | accepted |
| [0027](./0027-reidentification-workflow.md)                          | The re-identification workflow                                                   | accepted |
| [0028](./0028-my-connections.md)                                     | "My connections": list and revoke a person's connections                         | accepted |
| [0029](./0029-vault-and-azure-key-vault-providers.md)                | Vault and Azure Key Vault providers and dynamic secret leases                    | accepted |
| [0030](./0030-audit-api-and-export.md)                               | The audit API, "why was this blocked?" and the export as OCSF                    | accepted |
| [0031](./0031-overview-aggregates.md)                                | The overview aggregates of the console's question cards                          | accepted |
| [0032](./0032-platform-lifecycle-events.md)                          | Platform lifecycle events: deleted people, expired licenses and the tenant purge | accepted |

The MCP sign-in at the platform (OAuth with PKCE) is the platform's
(`fundusstack`); [0021](./0021-client-setup-and-sign-in-end-to-end.md) proves it end to end with the gateway.
