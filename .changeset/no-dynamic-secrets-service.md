---
"@fundusstack/service-mcp-gateway": minor
---

BREAKING: the credential mode `dynamic_secret` and its leases are gone. The API no longer accepts or answers `dynamic_secret`, the error code `secret_kind_mismatch` is gone, and a Vault `mounts` entry of the kind `dynamic` no longer issues secrets.

Migration 0029 turns every `dynamic_secret` server into a `stored_secret` server without a secret. Its approval, tools and permissions stay, but every call is refused with `credential_unavailable` (`not_configured`) until an administrator stores a secret for it. The operator guide's "Upgrades and migrations" says how.
