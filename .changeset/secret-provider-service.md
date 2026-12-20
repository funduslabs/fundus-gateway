---
"@fundusstack/service-mcp-gateway": minor
---

BREAKING: the gateway reads no vault itself any more. The setting `secrets` (`vault`, `azureKeyVault`, `static`) is gone, and a configuration that still has it does not start. Secret references are resolved by the secret provider of the new setting `secretProvider` (`address`, `timeout`) over its HTTP contract, with the gateway's own token for the server's tenant. Only `vault://` references are accepted; `azkv://` is gone.

Without `secretProvider` the gateway refuses every secret reference with `422` `secret_provider_missing`, and a server that still holds one gets no credential (`-31004`, `secret_provider_missing`). The readiness checks `vault:connection` and `azure-key-vault:connection` are gone; `key-management:connection` stays for a transit server.

New: `GET /v1/credential-modes` lists the credential modes the installation offers, without `secret_reference` when it has no secret provider.

The operator guide's "Upgrades and migrations" says how servers whose reference was answered by Vault, Azure Key Vault or `static` move: run a secret provider, or register them again as `stored_secret`.
