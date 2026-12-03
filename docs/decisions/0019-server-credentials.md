# 0019: Server credentials and secret references

- Status: accepted (the providers and leases: [ADR 0029](./0029-vault-and-azure-key-vault-providers.md))
- Date: 2026-12-02
- Builds on: [ADR 0002](./0002-mcp-proxy-design.md) §6.2, §6.3, §6.5,
  [ADR 0008](./0008-server-registration-and-tool-discovery.md),
  [ADR 0009](./0009-server-approval-and-status.md) §1, §4,
  [ADR 0013](./0013-tool-definition-pinning.md) §4,
  docs/api.md rule 5
- Amended by: [ADR 0025](./0025-oauth-per-person-connections.md) (§2: an `oauth_per_person` server is configured with `oauth` on the same resource)

## Context

FUN-77 lets the platform team offer servers "without personal tokens": the
gateway fetches the credential of a target system at runtime and adds it
to the upstream request, so no client and no MCP server holds a
long-lived secret, and the client's own token is never passed through
(ADR 0002 §6.3). Servers carry a credential mode since registration
(FUN-68): `none`, `secret_reference`, `dynamic_secret` or
`oauth_per_person`. A server whose tools could not be listed without its
credential waits as `discovery_pending` with `configure_credentials`.
`@funduslabs/secrets` (0.3) parses secret references (`vault://…`,
`azkv://…`) and resolves them with one `SecretProvider` per scheme; the
Vault and Azure Key Vault providers are wired into the gateway by FUN-81,
OAuth per person by FUN-82. The ticket leaves open where the configuration
lives in the API, who may read it, whether a change needs a new approval
and how a provider failure reaches the client.

## Decision

1. **The mode is set at registration and immutable.** The approver
   approved the server with its mode (the approval snapshot holds it, and
   `shared_credential` warns that one credential serves every user). A
   mode change would change what was approved, so it is not offered:
   another mode is another registration. Revisit when the console needs
   it; a mode change would then withdraw the approval like a new URL
   (ADR 0009 §4).
2. **A sub-resource holds the configuration.** `GET` and `PATCH
   /v1/servers/{id}/credentials` (type `server-credentials`, id the
   server's) with their own strong `ETag`, so a credential change never
   conflicts with a rename. Only `secret_reference` and `dynamic_secret`
   servers have something to configure (`409`
   `credentials_not_configurable` for the others): a secret reference,
   never a value, parsed by `@funduslabs/secrets`. A `dynamic_secret` is a
   Vault secret (`vault://<mount>/<path>#<field>`, e.g. a database role's
   `password`). A reference whose scheme no configured provider resolves
   is `422` `secret_provider_missing`. The whole configuration is given
   with each `PATCH`; `reference: null` removes it. Stored in
   `servers_server` (`credential_reference`, `credential_injection`,
   `credential_header_name`, `credential_updated_at`), with check
   constraints for the combinations.
3. **How the credential is sent.** `authorization_bearer` sends
   `Authorization: Bearer <value>`; `header` sends the value as it is in
   `headerName`, e.g. `X-API-Key`, or `Authorization` for a value with its
   own scheme. Headers the gateway generates or that steer the connection
   (`Content-Type`, `Accept`, `Host`, `Cookie`, `traceparent`, `Mcp-*`,
   `Proxy-*`, …) are refused, as the upstream client refuses them again.
4. **Resolved per upstream operation, never kept.** The gateway resolves
   the reference for the server's tenant right before each upstream
   operation (a discovery or definition check with all its pages, a call)
   and passes the value only as that operation's request headers. It is never stored, logged, answered, put in an
   event or exported. A value no header can carry (control characters,
   line breaks) is refused. A reference that does not resolve is
   `credential_unavailable`, naming only the provider's code
   (`secret_not_found`, `secret_provider_missing`, `credential_invalid`);
   what a provider says may hold secret details and is dropped. Caching a
   resolved value or a dynamic secret's lease until it expires belongs to
   the provider wiring (FUN-81); without it, every request resolves
   anew.
5. **Discovery and checks use the credential.** Setting a reference
   resolves it once (`422` when it does not resolve), so a typo is found
   at configuration and not by the next call. A server that waits for its
   credential is discovered again with it before anything is written:
   `422` as at registration, and `discovery_failed` with
   `credential_rejected` when the server answers `401` to the configured
   credential. A successful discovery stores the tools, opens an approval
   request (reason "The server's credential was configured.") and starts
   the definition checks; the server becomes `pending_approval`. Unlike a
   registration, the configuring principal's approval is not recorded
   automatically; deciding the request follows the approval policy. Every
   definition check sends the credential; a configuration change takes
   over a check in flight, which listed with the old credential, and
   checks again right away. A new URL is discovered without a credential
   and removes the configuration (with
   `mcp_gateway.server_credentials_changed`, `none`): a credential is
   configured for one target system and never follows a URL edit to
   another origin.
6. **Readable only with `server#manage`.** A reference names where a secret
   of the target system lies. Approvers and kill-switch holders read
   servers without it; whoever may change the server reads and changes its
   credential (`mcp_gateway.manage_servers`, `server#manage`), and anyone
   else gets `404`.
7. **No re-approval for a configuration change.** The mode, and with it
   what the approver accepted, stays. A changed reference or injection is
   a state change with its event, `mcp_gateway.server_credentials_changed`
   with `credentialKind` `shared` (or `none` once the reference is
   removed), and nothing else. The product owner may decide otherwise
   later.
8. **Calls.** The `tools/call` path (ADR 0017 §2) resolves the credential
   at its credential step for that call only and sends it as configured;
   the client's `Authorization` header and cookies are never forwarded. A
   server without a configured reference, or whose reference does not
   resolve, answers `-31004` with `data.reason` `credential_unavailable`
   and a message naming the provider's code and telling the client to ask
   an administrator to check the server's credential; the upstream server
   is not called. The audit records the refusal with the call (FUN-78).
9. **Providers from `fundus.config.yaml`.** `secrets` of the gateway's
   section lists the providers; FUN-81 adds `vault` and `azkv`. Until
   then, and for development, tests and installations without a vault,
   `secrets.static` maps references to values that are themselves
   configuration references (`${env:NAME}`, `${file:/path}`). With
   `platform.tenancy: multi` each entry names its `tenantIds`, so one
   tenant cannot reference another's secret; an entry of another tenant
   resolves like an unknown one.

## Consequences

- The platform team configures a credential once per server. Clients
  never see it; the server's upstream receives only its own target
  credential on each request, never the client's token, as the stub MCP
  server proves in the features.
- Whoever holds `server#manage` decides which tenant secret a server's
  URL receives. Binding a secret to the origins it may be sent to is a
  provider concern (Vault policies per tenant and path with FUN-81; an
  `origins` list for `static` entries if needed), not enforced here.
- Every upstream request resolves its secret. With `static` that costs
  nothing; FUN-81 caches Vault and Azure Key Vault answers and dynamic
  secret leases within their expiry.
- `@funduslabs/mcp-gateway-sdk` gains `servers.credentials`,
  `servers.updateCredentials` and `useServerCredentials`.

## Alternatives considered

- **Credential attributes on `servers`:** one resource less, but every
  console reader would see references, and a rename would conflict with a
  credential change on the same `ETag`.
- **A mode change through the sub-resource:** flexible, but it would let a
  personal-credential server become a shared-credential one without the
  approver who accepted it.
- **Resolving at configuration only and storing the value:** fewer calls
  to the vault, but the gateway would hold long-lived secrets, the very
  thing the feature removes.
- **Passing the provider's error message on:** more helpful, but it may
  carry paths, tokens or other secret details; the code is enough to act.
