---
"@fundusstack/mcp-gateway-contracts": minor
---

BREAKING: the boolean fields of the events follow the names of the code style (a question with `is` or `should`):

- `mcp-gateway.server.approved`: `selfApproved` → `isSelfApproved`
- `mcp-gateway.server.observe_mode_changed`: `observed` → `isObserved`
- `mcp-gateway.permission.granted` and `mcp-gateway.permission.revoked`: `includeSubteams` → `shouldIncludeSubteams`
