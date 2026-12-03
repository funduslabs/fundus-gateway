---
"@funduslabs/service-mcp-gateway": patch
---

`deploy/demo` starts the bundle as a local demo with stub MCP servers, a stub OAuth target and a webhook receiver, and fills it through the platform's and the gateway's APIs: a tenant with an owner, an administrator, two people and a team, servers in every state (pending, approved, blocked, a changed tool awaiting re-approval) and from the catalog templates, two virtual servers with grants, observe mode, a kill switch, a connected account, a few hundred tool calls and a pending re-identification (`demo/up.sh`, `demo/down.sh`, `demo/reset.sh`). `generate-env.sh` takes the file to write as an optional argument.
