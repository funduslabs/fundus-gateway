---
"@fundusstack/mcp-gateway-sdk": minor
---

`settings` reads and changes the gateway settings (`isSecondApproverRequired`, whether nobody approves their own server) and lists who changed them; `useSettings` and `useSettingChanges` for React. `IApproval` has `author`, the principal that may not decide the request while a second person is asked for, otherwise `null`. Needs a gateway that answers `author`.
