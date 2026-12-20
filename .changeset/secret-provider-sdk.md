---
"@fundusstack/mcp-gateway-sdk": minor
---

New: `credentialModes.list()` and the hook `useCredentialModes` read `GET /v1/credential-modes`, the credential modes the installation offers. BREAKING: a secret reference is `vault://` only; the gateway no longer accepts `azkv://`.
