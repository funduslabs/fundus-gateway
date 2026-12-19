---
"@fundusstack/mcp-gateway-sdk": minor
---

BREAKING: the exported types follow the names of the code style. Every type carries the prefix `I` (`Server` → `IServer`, `McpGatewayClient` → `IMcpGatewayClient`, …), and arguments interfaces are named after their function:

- `ApplyRecommendedPermissionsOptions` → `IApplyRecommendedPermissionsArgs`
- `ApprovalDecisionOptions` → `IApproveApprovalArgs`
- `ApprovalRejectionOptions` → `IRejectApprovalArgs`
- `AuditExportInput` → `IExportAuditRecordsArgs`
- `CreateConnectionAuthorizationOptions` → `ICreateConnectionAuthorizationArgs`
- `CreateGatewayOptions` → `ICreateGatewayArgs`
- `CreateKillSwitchOptions` → `ICreateKillSwitchArgs`
- `CreatePermissionOptions` → `ICreatePermissionArgs`
- `CreateReidentificationOptions` → `ICreateReidentificationArgs`
- `CreateServerOptions` → `ICreateServerArgs`
- `CreateVirtualServerOptions` → `ICreateVirtualServerArgs`
- `DeleteConnectionOptions` → `IDeleteConnectionArgs`
- `DeletePermissionOptions` → `IDeletePermissionArgs`
- `McpGatewayClientInput` → `ICreateMcpGatewayClientArgs`
- `McpGatewayClientProviderProps` → `IMcpGatewayClientProviderProps`
- `ReidentificationDecisionOptions` → `IReidentificationDecisionReason`
- `ServerWriteOptions` → `IServerWrite`
- `VirtualServerWriteOptions` → `IVirtualServerWrite`
- `ToolListInput` → `IToolListSelection`

`templates.list` returns a `readonly ITemplate[]` and `IServerOAuthChanges.scopes` is a `readonly string[]`. `auditRecords.exportRecords` with a blank `filter.from` fails with `bad_request` instead of sending no `filter[from]`. The responses are checked as before, by type guards instead of casts.
