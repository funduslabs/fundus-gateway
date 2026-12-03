# 0029: Vault and Azure Key Vault providers and dynamic secret leases

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0019](./0019-server-credentials.md) §4, §8, §9,
  [ADR 0017](./0017-tool-call-forwarding.md) §2,
  fundusstack ADR 0015 (amendments: the Vault provider, the Azure Key
  Vault provider)

## Context

ADR 0019 configures a server's credential as a secret reference and
resolves it through the `@funduslabs/secrets` providers listed in
`secrets` of `fundus.config.yaml`, with only a `static` provider until
FUN-81. Security teams often allow secrets only in their own vault, so
the first release needs HashiCorp Vault (KV references and dynamic
secrets) and Azure Key Vault. Both providers are published modules
(`@funduslabs/secrets-vault`, `@funduslabs/secrets-azure-key-vault`):
they log in, check tenants, mounts, vaults and prefixes before calling
the store, cache KV and Key Vault values for `cacheTtl`, and issue,
renew and revoke Vault leases on request, but renew or revoke nothing on
their own. The ticket leaves open how long a dynamic secret lives (per
call, per person, or shared with a maximum TTL), how a provider that is
down shows, and how its errors reach the client.

## Decision

1. **Configuration.** `secrets.vault` takes the provider's own schema
   (`vaultConfigSchema`: address, namespace, `token`, `approle` or
   `kubernetes` login with credentials by reference, `tenants`, `mounts`
   of kind `kv` or `dynamic` with an optional `{tenantId}` path prefix,
   `cacheTtl`, `timeout`, `maxLeases`), `secrets.azureKeyVault` its
   schema (`azureKeyVaultConfigSchema`: cloud, workload identity,
   managed identity, client secret or certificate, the vaults with
   `tenants` and an optional `{tenantId}--` secret prefix). Both are
   created at start and registered as the providers of `vault://` and
   `azkv://`. One provider serves a scheme: a `static` entry of a scheme
   Vault or Azure Key Vault serves stops the start, so an entry never
   shadows a secret of the security team's vault. With
   `platform.tenancy: multi`, a Vault that several tenants use (`tenants:
   "*"` or more than one named) needs a `{tenantId}` path prefix on every
   mount, and such an Azure Key Vault a `{tenantId}--` secret prefix;
   otherwise it names one tenant. This is the rule ADR 0019 §9 makes
   for `static` entries: one tenant's reference never reaches another
   tenant's secret: one provider login serves all of a vault's tenants,
   so only a prefix keeps them apart. A database engine's `creds/<role>` paths cannot carry
   such a prefix, so with several tenants on one Vault there are no
   dynamic secrets until `@funduslabs/secrets-vault` can bind a mount to
   its tenants (a follow-up in `fundusstack`).
2. **Mode and mount fit together.** With Vault configured, a
   `dynamic_secret` server names a `dynamic` mount and a
   `secret_reference` server does not (`422` `secret_kind_mismatch`).
   Resolving a dynamic mount as a plain reference would issue a lease
   that nothing revokes. The rule is checked again whenever a credential
   is acquired, so a provider configuration changed later never turns an
   approved dynamic secret into a long-lived stored one (the call is
   refused with `secret_kind_mismatch`). A dynamic reference with a
   version is `invalid_secret_reference`. The resolver behind OAuth per person
   ([ADR 0025](./0025-oauth-per-person-connections.md)), which reads a
   pre-registered client's secret, resolves stored secrets only and
   refuses a dynamic mount the same way. Without Vault (development,
   tests), a `dynamic_secret` reference resolves through `static` like
   any other.
3. **A dynamic secret lives for one upstream operation.** Every
   discovery, definition check and `tools/call` of a `dynamic_secret`
   server issues its own secret (`readDynamicSecret`), injects the
   configured field and releases it when the upstream request is over:
   the lease is revoked at once, also when the request failed or the
   client went away. While the request runs, the lease is renewed after
   half of its remaining time, for its first lifetime again, so a call
   that outlives the role's TTL keeps a working credential. Renewal stops
   at the longest upstream operation (`upstream.maxTimeout` or
   `discoveryTimeout`, plus 30 s); a holder that never released lets the
   lease end at its TTL. Issuing is not cancelled with the caller's
   request (the provider's `timeout` bounds it), so a request cut short
   after Vault issued the secret never loses its lease; the lease is
   revoked when the caller has gone meanwhile, and when the configured
   field is missing (`secret_field_missing`). A renewal that Vault answers
   as no longer renewable ends the renewals. Checking a new configuration
   issues one secret and revokes it after the check. Failed renewals and revocations are
   logged with the reference and the provider's code, never the lease
   id or a value. This is the most restrictive of the three options: no
   credential outlives the request it was issued for, none is shared
   between people or calls, and a call's credential tells the target
   system's own logs exactly which call it was. It costs one issue and
   one revocation per upstream request (for a database role, a `CREATE
   ROLE` and a `DROP ROLE`); per person or shared leases with a maximum
   TTL can be added as a per-server option when that load matters.
4. **Errors name the provider's code and the next step.** A credential
   the gateway cannot get refuses the call before the upstream server is
   called, with `-31004` `credential_unavailable` (ADR 0019 §8). The
   message names the provider's code and what to do: a vault that does
   not answer (`secret_provider_unavailable`) asks the client to try
   again later and an administrator to check the secret providers if it
   persists; a refusal of the vault's policy (`secret_forbidden`) asks an
   administrator to check that policy and the server's credential; a
   failed login (`secret_provider_auth_failed`) the gateway's providers;
   a missing secret or field, an inactive one and every other code the
   server's credential configuration. What the vault said is never
   passed on. The refusal is handed to the audit step of the call path
   with the call (`recordToolCall`, FUN-78). Configuring a reference that
   does not resolve is `422` `credential_unavailable` with the same code.
   A tool list that repeats the credential (in a description or a
   schema) is never stored: a discovery with a newly configured
   credential fails with `discovery_failed` `credential_echoed`, a
   definition check counts as failed. Otherwise the value would be kept
   in the tools and the approval snapshot, as ADR 0019 §8 already
   prevents for call results.
5. **Readiness reports each provider.** `/health/ready` gains
   `vault:connection` (Vault's `sys/health` answers `200`: initialised
   and unsealed, a standby counts) and `azure-key-vault:connection`
   (every configured vault answers at all; `401` without a token is the
   expected answer, a `5xx` or no answer fails, naming the vault). No
   credential is sent and no secret read, so probes never need a login
   and cost the providers nothing. A replica whose vault is down is not
   ready, as the ticket asks: it would refuse every call of a server
   with a credential in that vault.

## Consequences

- Security teams keep secrets in their own Vault or Azure Key Vault; the
  gateway holds only references and its own login to the vault, given by
  reference (`${env:…}`, `${file:…}`).
- Every request of a `dynamic_secret` server costs a round trip to Vault
  and the engine's work to create and drop the credential. Vault's
  `maxLeases` bounds the live leases per replica.
- A vault outage takes the gateway's replicas out of the load balancer,
  also for servers without a credential. Installations that prefer to
  stay ready can leave a provider out and accept that its servers are
  refused instead; a per-check opt-out is a later option.
- `@funduslabs/secrets-vault` 0.1 revokes a lease without `sync`, so
  Vault queues the revocation and confirms it before the secrets engine
  has dropped the credential; a failure of the engine then shows in
  Vault's logs, not the gateway's. Asking for a synchronous revocation is
  a follow-up in `fundusstack`.
- The definition checker issues a dynamic secret per check of every
  approved `dynamic_secret` server, every `definitionChecks.interval`.
- Features run Vault in dev mode with a database engine on the run's
  PostgreSQL and a local HTTP stub of Entra ID and Key Vault (there is no
  emulator), on a gateway started with both providers.

## Alternatives considered

- **A lease per person, or shared per server with a maximum TTL:** fewer
  calls to Vault, but a credential then serves several calls (or people),
  and a call's credential no longer identifies it; revoking on a
  person's removal needs bookkeeping across replicas. Kept as a later
  per-server option.
- **`static` entries before the vault's provider for the same scheme:**
  handy in development, but an entry could silently replace a secret the
  security team rotates in its vault.
- **Readiness that ignores the providers:** keeps replicas serving
  servers without a credential during a vault outage, but the ticket
  asks for the outage to show, and the calls of the affected servers
  would fail anyway.
- **Reading a secret to check readiness:** proves the login too, but
  costs a vault request per probe and per replica and fails readiness
  for a single misconfigured reference.
