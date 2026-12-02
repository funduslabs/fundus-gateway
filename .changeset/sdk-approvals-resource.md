---
"@funduslabs/mcp-gateway-sdk": minor
---

Add the `approvals` resource: `list`, `page` and `get` of the tenant's approval requests (`Approval`, with its `subject`, `snapshot`, `warnings` and `decisions`), and `approve(id, { reason? })` and `reject(id, { reason })`; React hooks `useApprovals` and `useApproval`. A server's status can be `approved`, `rejected` and `blocked`, and `servers.update(id, { status: "blocked" | "approved" }, { ifMatch })` blocks and unblocks it.
