---
"@fundusstack/module-mcp-gateway": minor
---

The new page "Settings" switches the rule that nobody approves their own server, shows who changed it, and warns when only one person may approve servers. A server and its approval request tell their author that another approver decides. Needs a gateway that answers `/v1/settings` and the `author` of an approval request.
