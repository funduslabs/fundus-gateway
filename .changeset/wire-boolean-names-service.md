---
"@fundusstack/service-mcp-gateway": minor
---

BREAKING: the boolean configuration keys, API attributes, filters and event fields follow the names of the code style (a question with `is`, `has`, `can` or `should`).

- Configuration: `http.validateResponses` → `http.shouldValidateResponses`, `upstream.allowHttp` → `upstream.isHttpAllowed`. The gateway refuses to start with an old key and names the new one.
- Filter: `GET /v1/catalog/virtual-servers` takes `filter[isUsable]` instead of `filter[usable]`.
- Attributes:
  - servers: `observed` → `isObserved`, also in `PATCH /v1/servers/{id}`
  - server credentials: `secretStored` → `isSecretStored`, `oauth.clientSecretStored` → `oauth.isClientSecretStored`
  - permissions and grantees: `includeSubteams` → `shouldIncludeSubteams`
  - approval decisions: `byRequester` → `isByRequester`
  - audit records and their export: `upstreamError` → `isUpstreamError`
  - tool permission checks: `allowed` → `isAllowed`, `call` → `canCall`, `granted` → `isGranted`, `available` → `isAvailable`, `admitted` → `isAdmitted`
  - virtual server tools: `available` → `isAvailable`; catalog tools: `usable` → `isUsable`
  - would-be denials: `meta.truncated` → `meta.hasMoreGroups`
  - denials overview: `truncated` → `hasMoreServers`, `hasMoreTools`; usage overview: `truncated` → `hasMoreServers`, `hasMoreVirtualServers`
- Events: `isSelfApproved` (`mcp-gateway.server.approved`), `isObserved` (`mcp-gateway.server.observe_mode_changed`), `shouldIncludeSubteams` (`mcp-gateway.permission.granted`, `.revoked`).
