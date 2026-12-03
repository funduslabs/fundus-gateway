---
"@funduslabs/service-mcp-gateway": minor
---

Resolve server credentials through HashiCorp Vault and Azure Key Vault: `secrets.vault` and `secrets.azureKeyVault` of `fundus.config.yaml` register `@funduslabs/secrets-vault` and `@funduslabs/secrets-azure-key-vault` at start (a `static` entry of a served scheme, or a vault open to every tenant without a `{tenantId}` prefix in `multi` tenancy, stops the start). A `dynamic_secret` server gets a new Vault secret for every discovery, definition check and `tools/call`, renewed while the upstream request runs and revoked when it is over; its reference must name a `dynamic` mount and a `secret_reference` none (`422` `secret_kind_mismatch`). A credential the gateway cannot get is `-31004` `credential_unavailable` with the provider's code and the next step. `/health/ready` reports `vault:connection` and `azure-key-vault:connection` (ADR 0029).
