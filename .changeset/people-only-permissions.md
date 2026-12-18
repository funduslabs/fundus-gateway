---
"@fundusstack/service-mcp-gateway": minor
"@fundusstack/mcp-gateway-contracts": minor
"@fundusstack/mcp-gateway-sdk": patch
---

Re-identifying and connecting an account are rights only people hold, enforced by the platform (FUN-272): the manifest marks `mcp-gateway.reidentify_audit` and the new `mcp-gateway.connect_accounts` with `isPeopleOnly`, and the gateway no longer compares the kind of principal. A service account, which can hold neither, gets `403` `permission_missing` instead of `person_required` or `connection_needs_user`. Starting and completing a connection now need `mcp-gateway.connect_accounts` besides `mcp-gateway.use`: give it to the people who connect their own accounts (for example through the role `member`). `permissions.connectAccounts` names it.
