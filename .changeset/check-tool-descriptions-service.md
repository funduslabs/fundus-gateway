---
"@fundusstack/service-mcp-gateway": minor
---

Every new or changed tool definition is checked for hidden instructions to the AI before it is approved, with fixed patterns inside the gateway. An approval request names each suspicious passage with its reason in `findings`. With a finding, a server is no longer approved on registration, and approving needs a written reason (`400` without one). Pending requests from before the upgrade are checked too. The check does not find every hidden instruction.
