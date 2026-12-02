---
"@funduslabs/service-mcp-gateway": minor
---

Approve servers (FUN-69, ADR 0009): registering a server opens an approval request with `@funduslabs/approvals` (one approver, who may be the requester; a registering principal with `mcp_gateway.approve_servers` approves on registration), `GET /v1/approvals`, `GET /v1/approvals/{id}`, `POST /v1/approvals/{id}/approve` and `/reject`, the server statuses `approved`, `rejected` and `blocked` with block and unblock through `PATCH /v1/servers/{id}`, and the table `approvals_request`.
