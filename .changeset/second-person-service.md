---
"@fundusstack/service-mcp-gateway": minor
---

An organisation can require that nobody approves their own server (`PATCH /v1/settings`, off by default). A server registered by someone who may approve servers then waits for a second person, and whoever registered a server or last set its URL can decide neither its approval nor that of its changed tools. Open requests keep their rule, and kill switches still work at once and alone. Changing the rule needs the new permission `mcp-gateway.manage_settings`, which no other permission includes; give it to people who do not approve servers. `GET /v1/setting-changes` and the event `mcp-gateway.settings.changed` say who changed the rule, when, and from which value to which. An approval request names its `author`, and `GET /v1/overview/pending` no longer counts requests the caller is the author of.
