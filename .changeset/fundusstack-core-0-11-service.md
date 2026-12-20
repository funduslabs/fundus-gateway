---
"@fundusstack/service-mcp-gateway": minor
---

BREAKING: the gateway runs on `@fundusstack/core` 0.11 and the stack packages built on it: server 0.26, approvals 0.6, pseudonymization 0.6.6, events-server 0.10, platform-sdk 0.30, authz 0.11, config 0.4, manifest 0.10, mtls 0.5, secrets 0.11 with secrets-vault and secrets-azure-key-vault 0.3. Secret references (`vault://`, `azkv://`) and the `secrets` settings work as before: secrets 0.11 no longer combines providers or parses `azkv://`, so the gateway does both itself until FUN-220 moves it to the secret provider contract.

- Migration `0028_approval_decisions_is_by_requester` renames `byRequester` to `isByRequester` in the stored decisions of every approval request, as approvals 0.5 and later read them. A gateway older than this one cannot read decisions written after it.
- A metrics port (`telemetry.prometheus`) that is taken now stops the start instead of leaving `/metrics` off.
- Responses no longer remove an `X-Request-Id` header: the stack sets none, the trace ID is the only correlation ID.
