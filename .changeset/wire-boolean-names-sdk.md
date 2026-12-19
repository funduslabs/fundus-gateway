---
"@fundusstack/mcp-gateway-sdk": minor
---

BREAKING: the boolean attributes and filters follow the names of the code style (a question with `is`, `has`, `can` or `should`), as the gateway's API now answers them. Needs a gateway with the renamed API.

- `IServer.observed` → `isObserved`; `servers.update(id, { isObserved })`
- `IServerCredentials.secretStored` → `isSecretStored`, `oauth.clientSecretStored` → `oauth.isClientSecretStored`
- `IPermissionSubject.includeSubteams` → `shouldIncludeSubteams`
- `IApproval` decisions: `byRequester` → `isByRequester`
- `IAuditRecord.upstreamError` → `isUpstreamError`
- `IToolPermissionCheck`: `allowed` → `isAllowed`, `call` → `canCall`, `granted` → `isGranted`, `available` → `isAvailable`, `admitted` → `isAdmitted`
- `IVirtualServer` tools: `available` → `isAvailable`
- Catalog tools: `usable` → `isUsable`; `ICatalogFilter.usable` → `isUsable` (`filter[isUsable]`)
- `IWouldBeDenialsSummary.truncated` → `hasMoreGroups`
- `IDenialsOverview.truncated` → `hasMoreServers` and `hasMoreTools`; `IUsageOverview.truncated` → `hasMoreServers` and `hasMoreVirtualServers`
