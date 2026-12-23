---
"@fundusstack/mcp-gateway-sdk": minor
---

`IApproval` has `findings`, the suspicious passages of the tool definitions to approve, `null` for a request closed before the gateway checked definitions, and the warning `suspicious_definition`. Approving a request with findings needs a reason. Needs a gateway that answers `findings`.
