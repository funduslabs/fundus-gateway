---
"@funduslabs/mcp-gateway-sdk": minor
---

`Tool` carries its pin: `status` (`pending_approval`, `approved`, `changed`, `rejected`), `definitionHash`, `approvedDefinitionHash` and `approvedAt`. A server's approval `snapshot` lists each tool with its full `definition` and `definitionHash`. An `Approval` can be about a tool (`subjectType: "tools"`), whose `snapshot` holds the diff of its definition (`previous`, `current`, `changedFields`), and its requester or closer can be the gateway itself (`type: "system"`).
