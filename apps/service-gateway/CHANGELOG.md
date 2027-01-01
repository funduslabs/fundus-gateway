# @fundusstack/service-gateway

## 0.95.1

### Patch Changes

- 5b5966e: `generate-certificates.sh` of the bundle now signs with SHA-256. With the `openssl` that comes with macOS it issued certificates signed with SHA-1, which the services refuse (`CA signature digest algorithm too weak`). If you created your certificates on macOS, run the script again. The authority can stay.
- @fundusstack/gateway-sdk@0.95.1

## 0.95.0

### Minor Changes

- a4f15c6: Connecting an account follows the server's own sign-in challenge: the gateway asks the server for its tools without a credential and reads the Protected Resource Metadata at the `resource_metadata` URL of the `401` answer (RFC 9728 § 5.1), as the MCP authorization specification asks. Before, it looked only at the well-known URLs, so a server that offers its metadata anywhere else could not be connected. Without `resource_metadata` the well-known URLs are read as before. The scopes of the challenge, when it names any, are asked for instead of those of the metadata; scopes configured for the server still win. Servers that are already connected keep the authorization server found before.
- 1473e46: The gateway runs on the platform 0.92 and asks for it (`requiredPlatformVersion` is `^0.92`). Update the platform first, then the gateway. The Compose bundle and the umbrella chart install the platform 0.92.0.

### Patch Changes

- 8f3e58a: A call to an address that the platform blocks, such as the one of a deleted connector, is reported as a refused address (`upstream_address_forbidden`, `oauth_url_forbidden`) instead of as a fault of the installation.
- Updated dependencies [1473e46]
  - @fundusstack/gateway-sdk@0.95.0

## 0.94.0

### Minor Changes

- a5ab9e8: The gateway runs on the platform 0.91 and asks for it (`requiredPlatformVersion` is `^0.91`). Update the platform first, then the gateway. The Compose bundle and the umbrella chart install the platform 0.91.0.

### Patch Changes

- Updated dependencies [a5ab9e8]
  - @fundusstack/gateway-sdk@0.94.0

## 0.93.0

### Patch Changes

- @fundusstack/gateway-sdk@0.93.0

## 0.92.0

### Minor Changes

- 24e912c: The gateway runs on the platform 0.90 and asks for it (`requiredPlatformVersion` is `^0.90`). Update the platform first, then the gateway. The Compose bundle and the umbrella chart install the platform 0.90.0.

### Patch Changes

- Updated dependencies [24e912c]
- Updated dependencies [d51ef3b]
  - @fundusstack/gateway-sdk@0.92.0

## 0.91.0

### Minor Changes

- 87ec501: The gateway runs on the platform 0.89 and asks for it (`requiredPlatformVersion` is `^0.89`). Update the platform first, then the gateway. The Compose bundle and the umbrella chart install the platform 0.89.0.

### Patch Changes

- Updated dependencies [87ec501]
  - @fundusstack/gateway-sdk@0.91.0

## 0.90.0

### Minor Changes

- 7af54c6: A service of the installation can ask how many successful, failed and blocked tool calls the users it names made on a finished day (`POST /v1/gateways/{id}/count-tool-calls`, `audit.countToolCalls` in the SDK). A day has no totals when fewer than five of them made calls or almost all calls are of one, and it is answered for one list of users only. No person can hold the permission.

### Patch Changes

- 91a1e85: Counting the tool calls at the gateway of another organization is answered with `404` like at one that does not exist, as every other operation does, instead of `403`.
- Updated dependencies [91a1e85]
- Updated dependencies [7af54c6]
  - @fundusstack/gateway-sdk@0.90.0

## 0.89.3

### Patch Changes

- 16de586: An upstream server that refuses MCP 2026-07-28 with `-32022` (unsupported protocol version), with any HTTP status, is now asked to `initialize` with an earlier version instead of failing with `upstream_rpc_error`. Slack's MCP server answers this way, so its tools could not be discovered.
- @fundusstack/gateway-sdk@0.89.3

## 0.89.2

### Patch Changes

- 1fc556d: A server that waits for its registering person's connection (`connect_account`) and then refuses to list its tools with the new token no longer fails silently: the callback returns to My connections with `connected=<serverId>&discovery=<code>`, and the gateway logs the warning `pending discovery after connecting failed` with the server, the reason and the upstream JSON-RPC error code or HTTP status. The connection stays and the server keeps waiting, as before.
- Updated dependencies [1fc556d]
  - @fundusstack/gateway-sdk@0.89.2

## 0.89.1

### Patch Changes

- d9e4088: A server with a configured issuer and no configured scopes asks for the scopes its Protected Resource Metadata names, if that metadata names the issuer (`@fundusstack/server-sdk` 0.88.1), so Slack's MCP server connects. The console sets, changes and clears a server's scopes in its OAuth client form; the operator guide explains them.
- @fundusstack/gateway-sdk@0.89.1

## 0.89.0

### Patch Changes

- Updated dependencies [5a032f7]
  - @fundusstack/gateway-sdk@0.89.0

## 0.88.0

### Minor Changes

- a2d6731: The gateway runs on the platform 0.88 and asks for it (`requiredPlatformVersion` is `^0.88`). Update the platform first, then the gateway. The Compose bundle and the umbrella chart install the platform 0.88.0.

### Patch Changes

- Updated dependencies [a2d6731]
  - @fundusstack/gateway-sdk@0.88.1

## 0.87.1

### Patch Changes

- 1700efa: The SpiceDB schema fragment and its names are part of the service instead of the internal package `@fundusstack/gateway-authz`. Nothing changes for an installation.
- 3976b31: The client for upstream MCP servers is part of the service instead of the internal package `@fundusstack/gateway-upstream`. Nothing changes for an installation.
- Updated dependencies [60961df]
  - @fundusstack/gateway-sdk@0.88.0

## 0.87.0

### Minor Changes

- 1d512b7: **Breaking.** The Fundus MCP Gateway is now the Fundus Gateway, with the slug `gateway`. The image and chart are `service-gateway` (before: `service-mcp-gateway`), the umbrella chart is `fundus-gateway`, the API is at `/api/gateway/v1`, the console at `/gateway`, events are `gateway.*`, the configuration section is `products.gateway`, and environment variables start with `GATEWAY_`. The database schema is `gateway`, created by one new first migration: there is no upgrade from `service-mcp-gateway`, install it anew. Needs the platform 0.87 (`requiredPlatformVersion` `^0.87`), whose entry point is `service-proxy`; the chart value `networkPolicy.gatewayPodLabels` is now `networkPolicy.proxyPodLabels`. The versions continue above those of the platform's former image `service-gateway`.

### Patch Changes

- Updated dependencies [1d512b7]
  - @fundusstack/gateway-contracts@0.87.0

## 0.41.0

### Minor Changes

- 1f11077: Needs the platform 0.86 (`requiredPlatformVersion` `^0.86`): upgrade the platform first. The console no longer has the pages "Fundus Products" and "Support" of its own.

### Patch Changes

- Updated dependencies [1f11077]
  - @fundusstack/mcp-gateway-contracts@0.15.2

## 0.40.0

### Minor Changes

- d005e04: Needs the platform 0.85 (`requiredPlatformVersion` `^0.85`): upgrade the platform first. The service is built with `@fundusstack/platform-sdk` and `@fundusstack/server-sdk` 0.85.0, which replace the separate packages it used before.

### Patch Changes

- Updated dependencies [d005e04]
  - @fundusstack/mcp-gateway-contracts@0.15.1

## 0.39.0

### Minor Changes

- a8934a9: Needs the platform 0.82 (`requiredPlatformVersion` `^0.82`): upgrade the platform first. Its gateway always passes on the `413` for a body that is too large; under load a client now and then got a `502` instead.

## 0.38.0

### Minor Changes

- cf29c8d: The audit log names a call with a browser session by the client "Console" in the list, the details, the filter, both exports and a re-identification. Until now such calls had no client; records from before keep none.
- 7f9b132: Keep how far each person got in the guided tour (`GET` and `PATCH /v1/me/tour`), deleted with the person and the tenant, and report how tours go as events without personal data.
- 71727a4: Needs the platform 0.81 (`requiredPlatformVersion` `^0.81`): upgrade the platform first. An operation of the API reads at most 1 MiB and answers a larger body with `413` `request_too_large`; the MCP endpoint keeps its own limit (`mcp.requestBodyLimit`).

### Patch Changes

- 9a8eb2e: The OpenAPI document says that the MCP endpoint also takes the session of a page of the console, as it always did.
- e6ea32f: A deleted tenant leaves nothing behind for good (`FUN-554`). The gateway no longer sends `mcp-gateway.tenant_data.purged` for a tenant that is deleted itself: the platform takes no event of such a tenant, so every one was given up after ten attempts and stayed in the outbox. The final deletion now deletes the tenant's outbox too. When only the gateway's data of a tenant is deleted, the event is sent as before.

  Handled platform events are forgotten after 30 days also for a deleted tenant, together with what earlier versions left in its outbox. `durations.lifecycleSweep` (1 hour) sets how often.

- Updated dependencies [e6ea32f]
- Updated dependencies [da3156a]
  - @fundusstack/mcp-gateway-contracts@0.15.0

## 0.37.0

### Minor Changes

- fc0701f: Tenants below the domain of the demos can use the gateway: set `platform.demos.baseUrl` to `https://<platform.demos.baseDomain>` when the platform has such a domain. The umbrella chart checks that both name the same one. Without the setting nothing changes.
- 5c54383: In a demo of the platform, `createServer`, a new URL in `updateServer`, storing a configuration with `updateServerCredentials`, `createConnectionAuthorization` and its callback are refused with `403` `feature_off_in_demo`, and with `503` `demo_mode_unknown` while the platform does not say whether the organization is a demo. Nothing is called or stored then. Servers and connections that exist go on working, and every other organization is unaffected.
- 0d85d50: Needs the platform 0.80 (`requiredPlatformVersion` `^0.80`): upgrade the platform first. The manifest names the features that are off in demos, which an older platform refuses to read.

### Patch Changes

- Updated dependencies [db3a65d]
  - @fundusstack/mcp-gateway-contracts@0.14.0

## 0.36.0

### Minor Changes

- ca60172: Needs the platform 0.79 (`requiredPlatformVersion` `^0.79`): upgrade the platform first, best to 0.79.1. The platform 0.79.0 can block when many requests arrive at once, and its console does not load this gateway's console module, which is built for 0.79.1. The Compose bundle and the chart run the platform 0.79.1 (`fundus-platform` 0.79.1: `service-platform` and `service-gateway` 0.79.1, `app-platform` 0.27.8 and the SMTP mail service `service-smtp-mail` 0.2.1).

### Patch Changes

- cf9cd0f: Many first tool calls at once no longer block the gateway. A call reads its organisation's data key while it holds a database connection, and the key was read through the same connections, so with `database.poolSize` such calls at once every connection waited for another one and the replica answered nobody until a restart. The data keys now have two connections of their own per replica. A request that gets no connection within the new `database.connectionTimeout` (`10s`) fails with `503` `database_unavailable`, and the metric `db.client.connection.timeouts` counts it by pool.

## 0.35.0

### Minor Changes

- 66d5ca5: Needs the platform 0.78 (`requiredPlatformVersion` `^0.78`): upgrade the platform first. The Compose bundle and the chart run the platform 0.78.0 (`fundus-platform` 0.78.0: `service-platform` and `service-gateway` 0.78.0, `app-platform` 0.27.6), which measures its mail queue and can alert on it (`fundus-platform.service-platform.metrics.prometheusRule.enabled`); its SMTP mail service stays at 0.2.0.

## 0.34.0

### Minor Changes

- bbcd04e: Needs the platform 0.77 (`requiredPlatformVersion` `^0.77`): upgrade the platform first. The platform sends every mail through a mail service and no longer knows SMTP (`platform.mail.smtp` is removed). The Compose bundle and the chart run the platform 0.77.0 (`fundus-platform` 0.77.0, app-platform 0.27.5) with its SMTP mail service `service-smtp-mail` 0.2.0, which hands every mail to Mailpit; only the platform reaches it, and the MCP gateway reaches neither it nor Mailpit, which `check-health.sh` and the chart's smoke test check. Upgrading the bundle: add `MAIL_SIGNING_SECRET` to `.env` and move your SMTP settings to `smtp-mail.config.yaml`. Upgrading the chart: move them to `fundus-platform.service-smtp-mail.config.smtp` and add `mail-signing-secret` to the platform's Secret. `deploy/README.md` and the chart's README, "Mail", describe a real mail server and a mail service of your own.

## 0.33.0

### Minor Changes

- f9338b8: An organisation can require that nobody approves their own server (`PATCH /v1/settings`, off by default). A server registered by someone who may approve servers then waits for a second person, and whoever registered a server or last set its URL can decide neither its approval nor that of its changed tools. Open requests keep their rule, and kill switches still work at once and alone. Changing the rule needs the new permission `mcp-gateway.manage_settings`, which no other permission includes; give it to people who do not approve servers. `GET /v1/setting-changes` and the event `mcp-gateway.settings.changed` say who changed the rule, when, and from which value to which. An approval request names its `author`, and `GET /v1/overview/pending` no longer counts requests the caller is the author of.

### Patch Changes

- c05171a: A server registered shortly after the gateway was enabled can be approved at once. On a new installation the platform refuses the gateway's first relationship until it has read the gateway's manifest, and every later change of the organisation waited for the next retry, so approving the server answered `404` "The approval does not exist." A change now delivers the older one it waits for first, in the same order. An older one that is refused again keeps its attempts and its schedule.
- Updated dependencies [b6d7bb1]
  - @fundusstack/mcp-gateway-contracts@0.13.0

## 0.32.0

### Minor Changes

- dd381ce: Every new or changed tool definition is checked for hidden instructions to the AI before it is approved, with fixed patterns inside the gateway. An approval request names each suspicious passage with its reason in `findings`. With a finding, a server is no longer approved on registration, and approving needs a written reason (`400` without one). Pending requests from before the upgrade are checked too. The check does not find every hidden instruction.

## 0.31.0

### Minor Changes

- a3caaa5: Needs the platform 0.74 (`requiredPlatformVersion` `^0.74`): upgrade the platform first. The Compose bundle and the chart run the platform 0.74.0 (`fundus-platform` 0.74.0, app-platform 0.27.0).

## 0.30.0

### Minor Changes

- d83ea2f: Needs the platform 0.72 (`requiredPlatformVersion` `^0.72`): upgrade the platform first. The Compose bundle and the chart run the platform 0.72.0 (`fundus-platform` 0.72.0, app-platform 0.26.1).

## 0.29.0

### Minor Changes

- d908b5f: The shared credential of a server and the secret of a pre-registered OAuth client are secrets of the platform, `secret://<folder>/<NAME>`. The gateway stores only the reference, binds the secret to the server for the person who configures it, who needs the right `use`, and ends the binding when the server no longer needs it. It resolves values as itself, keeps them in memory only, and drops them in every replica on the platform's events.

  Breaking:

  - **Credentials of servers have to be entered again.** The database migration deletes the secrets the gateway stored itself, the `vault://` references and the pre-registered OAuth clients whose secret was one of either. These servers keep their approval, tools and permissions, but their calls are refused with `credential_unavailable` until somebody chooses a secret of the platform. People's connections stay.
  - Needs the platform 0.71.1 or a later 0.71.x: upgrade the platform first.
  - `secretProvider` is gone and stops the start. `vault://` references are refused.
  - `secret` and `oauth.clientSecret` of `PATCH /v1/servers/{id}/credentials` and the credential mode `stored_secret` of servers and templates are gone, as are `isSecretStored` and `oauth.isClientSecretStored`.
  - Add `platform.secret.updated`, `platform.secret.deleted`, `platform.secret_binding.deleted` and `platform.secret_source.updated` to the gateway's `internalSubscribers`.

  The operator guide, "Upgrades and migrations", says what to do before and after.

## 0.28.0

### Minor Changes

- 8aa90a0: Needs the platform 0.67 (`requiredPlatformVersion` `^0.67`): upgrade the platform first. The Compose bundle and the chart run the platform 0.67.0 (`fundus-platform` 0.67.0, app-platform 0.24.5).

## 0.27.0

### Minor Changes

- 872f100: The gateway reaches upstream servers that speak a legacy MCP version, 2025-03-26 to 2025-11-25, as the backward compatibility rules of Streamable HTTP 2026-07-28 describe. Every server is asked in 2026-07-28 first. A server that refuses with a `400` that is not an error of 2026-07-28 gets an `initialize` handshake, and the gateway keeps talking to it in a session per tenant, server and credential. Such servers can now be registered, discovered and called through virtual servers; before, their registration failed with `discovery_failed`. `createServer` describes the supported versions.
- 47ed7f8: Needs the platform 0.65 (`requiredPlatformVersion` `^0.65`): upgrade the platform first. The Compose bundle and the chart run the platform 0.65.0 (`fundus-platform` 0.65.0, app-platform 0.24.3).

## 0.26.0

### Minor Changes

- fa1e728: The gateway calls an `https` secret provider over mutual TLS with the certificate of `http.tls`, as it does the
  platform's internal address. In an installation with mutual TLS between its services (Fundus Cloud) the provider
  refused every `vault://` reference with `403` before, because the gateway presented no client certificate. Needs
  `@fundusstack/secrets` 0.13.

## 0.25.0

### Minor Changes

- ea29030: Needs the platform 0.62 (`requiredPlatformVersion` `^0.62`): upgrade the platform first. The Compose bundle and the chart run the platform 0.62.0 (app-platform 0.23.3), whose chart gives the bundled Valkey ACL users.
- 380ba2e: The Helm chart `fundus-mcp-gateway` is now the umbrella of the installation: it installs the platform chart `fundus-platform` 0.62.0, the new chart `service-mcp-gateway` of the gateway and the chart `module-mcp-gateway` of its console, two replicas of each by default. The gateway's section moves from `fundus-platform.service-platform.config.sections.products.mcp-gateway` to `service-mcp-gateway.config`, in a fundus.config.yaml of its own whose checksum rolls the replicas when it changes; the chart derives the platform's internal address, the way out, the certificate files and the secret references. The gateway's own Valkey is gone: it shares the installation's Valkey as the ACL user `mcp-gateway`, limited to keys `mcp-gateway:*` (`fundus-platform.valkey.users`), and the generated Secret's `valkey-url` names that user. The Deployment is now `<release>-service-mcp-gateway`. The production-like values use the platform's `setup` instead of operators.

## 0.24.0

### Minor Changes

- 8aacfba: Needs the platform 0.61 (`requiredPlatformVersion` `^0.61`): upgrade the platform first. Runs on the @fundusstack packages of that release (core 0.12, server 0.27, secrets 0.12, platform-sdk 0.33, testing 0.33). The gateway requests its token for the secret provider with the provider's own audience (`SECRET_PROVIDER_AUDIENCE`), which a provider of the 0.12 contract requires. The Compose bundle and the chart run the platform 0.61.0 (app-platform 0.23.2).

## 0.23.0

### Minor Changes

- 6cfe78b: The gateway provisions itself for a tenant when the platform enables it (`platform.product.enabled`), with the gateway as the actor of `mcp-gateway.gateway.provisioned`, so the owner of a new installation registers servers after the first sign-in without calling `POST /v1/gateway`. Every Valkey key now starts with `mcp-gateway:`, so the gateway can share the installation's Valkey with an ACL user limited to `~mcp-gateway:*`; `Idempotency-Key` records written before the upgrade are no longer found. The Compose bundle drops `mcp-gateway-valkey` for that shared Valkey: add `PLATFORM_VALKEY_PASSWORD` to an existing `.env` (`openssl rand -hex 24`).

### Patch Changes

- Updated dependencies [6cfe78b]
  - @fundusstack/mcp-gateway-contracts@0.12.0

## 0.22.0

### Minor Changes

- 75ef9b8: BREAKING: the gateway reads no vault itself any more. The setting `secrets` (`vault`, `azureKeyVault`, `static`) is gone, and a configuration that still has it does not start. Secret references are resolved by the secret provider of the new setting `secretProvider` (`address`, `timeout`) over its HTTP contract, with the gateway's own token for the server's tenant. Only `vault://` references are accepted; `azkv://` is gone.

  Without `secretProvider` the gateway refuses every secret reference with `422` `secret_provider_missing`, and a server that still holds one gets no credential (`-31004`, `secret_provider_missing`). The readiness checks `vault:connection` and `azure-key-vault:connection` are gone; `key-management:connection` stays for a transit server.

  New: `GET /v1/credential-modes` lists the credential modes the installation offers, without `secret_reference` when it has no secret provider.

  The operator guide's "Upgrades and migrations" says how servers whose reference was answered by Vault, Azure Key Vault or `static` move: run a secret provider, or register them again as `stored_secret`.

## 0.21.0

### Minor Changes

- 47ae0aa: BREAKING: the credential mode `dynamic_secret` and its leases are gone. The API no longer accepts or answers `dynamic_secret`, the error code `secret_kind_mismatch` is gone, and a Vault `mounts` entry of the kind `dynamic` no longer issues secrets.

  Migration 0029 turns every `dynamic_secret` server into a `stored_secret` server without a secret. Its approval, tools and permissions stay, but every call is refused with `credential_unavailable` (`not_configured`) until an administrator stores a secret for it. The operator guide's "Upgrades and migrations" says how.

## 0.20.0

### Minor Changes

- 07e2712: BREAKING: the gateway runs on the platform 0.57 (`requiredPlatformVersion` `^0.57`). The Compose bundle and the Helm chart pin `service-platform` and `service-gateway` 0.57.0 and `app-platform` 0.16.6 by digest, and the chart depends on `fundus-platform` 0.57.0.

  When you upgrade, apply the platform's renamed and moved configuration keys, or the platform does not start:

  - `webhooks.allowHttp` → `webhooks.isHttpAllowed`.
  - The same applies to `http.validateResponses` → `http.shouldValidateResponses`, `oauth.jwksUri.allowHttp` → `oauth.jwksUri.isHttpAllowed` and `oauth.jwksUri.allowPrivateNetworks` → `oauth.jwksUri.canReachPrivateNetworks`.
  - The platform's request limits move to its gateway: `platform.rateLimits.requestsPerClient` → `gateway.rateLimits.perClient`, `platform.durations.rateLimitWindow` → `gateway.durations.rateLimitWindow`, and `platform.products[].rateLimits` → `gateway.rateLimits.services.<slug>`.
  - The way out's `blockPrivateNetworks` → `shouldBlockPrivateNetworks`.
  - The platform's health checks moved to `/api/platform/v1/health/{live,ready}`.

## 0.19.0

### Minor Changes

- 979d7b2: BREAKING: the gateway runs on `@fundusstack/core` 0.11 and the stack packages built on it: server 0.26, approvals 0.6, pseudonymization 0.6.6, events-server 0.10, platform-sdk 0.30, authz 0.11, config 0.4, manifest 0.10, mtls 0.5, secrets 0.11 with secrets-vault and secrets-azure-key-vault 0.3. Secret references (`vault://`, `azkv://`) and the `secrets` settings work as before: secrets 0.11 no longer combines providers or parses `azkv://`, so the gateway does both itself until FUN-220 moves it to the secret provider contract.

  - Migration `0028_approval_decisions_is_by_requester` renames `byRequester` to `isByRequester` in the stored decisions of every approval request, as approvals 0.5 and later read them. A gateway older than this one cannot read decisions written after it.
  - A metrics port (`telemetry.prometheus`) that is taken now stops the start instead of leaving `/metrics` off.
  - Responses no longer remove an `X-Request-Id` header: the stack sets none, the trace ID is the only correlation ID.

## 0.18.1

### Patch Changes

- Updated dependencies [af67204]
  - @fundusstack/mcp-gateway-contracts@0.11.1

## 0.18.0

### Minor Changes

- dd10222: BREAKING: the boolean configuration keys, API attributes, filters and event fields follow the names of the code style (a question with `is`, `has`, `can` or `should`).

  - Configuration: `http.validateResponses` → `http.shouldValidateResponses`, `upstream.allowHttp` → `upstream.isHttpAllowed`. The gateway refuses to start with an old key and names the new one.
  - Filter: `GET /v1/catalog/virtual-servers` takes `filter[isUsable]` instead of `filter[usable]`.
  - Attributes:
    - servers: `observed` → `isObserved`, also in `PATCH /v1/servers/{id}`
    - server credentials: `secretStored` → `isSecretStored`, `oauth.clientSecretStored` → `oauth.isClientSecretStored`
    - permissions and grantees: `includeSubteams` → `shouldIncludeSubteams`
    - approval decisions: `byRequester` → `isByRequester`
    - audit records and their export: `upstreamError` → `isUpstreamError`
    - tool permission checks: `allowed` → `isAllowed`, `call` → `canCall`, `granted` → `isGranted`, `available` → `isAvailable`, `admitted` → `isAdmitted`
    - virtual server tools: `available` → `isAvailable`; catalog tools: `usable` → `isUsable`
    - would-be denials: `meta.truncated` → `meta.hasMoreGroups`
    - denials overview: `truncated` → `hasMoreServers`, `hasMoreTools`; usage overview: `truncated` → `hasMoreServers`, `hasMoreVirtualServers`
  - Events: `isSelfApproved` (`mcp-gateway.server.approved`), `isObserved` (`mcp-gateway.server.observe_mode_changed`), `shouldIncludeSubteams` (`mcp-gateway.permission.granted`, `.revoked`).

### Patch Changes

- Updated dependencies [c6e4a1f]
  - @fundusstack/mcp-gateway-contracts@0.11.0

## 0.17.2

### Patch Changes

- Updated dependencies [d7a9ac2]
- Updated dependencies [0fbe7d9]
  - @fundusstack/mcp-gateway-contracts@0.10.0

## 0.17.1

### Patch Changes

- ccc5974: The shared OpenAPI components are kept in `openapi/components.json` and added to `/_openapi.json` by a middleware; the routes in `src/routes/_openapi/` that only carried them and answered `404` are gone. The document is unchanged.

## 0.17.0

### Minor Changes

- 4df4d5e: The definition checks of a tenant pause while the platform reports the tenant suspended, marked for deletion or with the gateway disabled (`platform.tenant.updated`, `platform.product.disabled`), and resume, due at once, once the tenant is active and the gateway enabled again (`platform.product.enabled`). Nothing is deleted. Events that arrive late change nothing: the gateway keeps the latest state of each in the new table `lifecycle_tenant_state` (migration 0027), which the tenant purge deletes with the rest. Installations must add `platform.tenant.updated` to the `eventTypes` of the gateway's internal subscriber (`deploy/fundus.config.yaml` and the chart already do); without it a suspension does not pause the checks. This replaces the pause that followed the gateway's licence until licences were removed.

## 0.16.1

### Patch Changes

- Updated dependencies [1fcf911]
  - @fundusstack/mcp-gateway-contracts@0.9.0
  - @fundusstack/mcp-gateway-authz@0.0.0

## 0.16.0

### Minor Changes

- 7a5d1b8: The chart limits the gateway's egress with the NetworkPolicy `<release>-fundus-mcp-gateway-egress`: DNS
  (`networkPolicy.dnsTo`), the platform, the way out of the platform's gateway, the gateway's Valkey, the bundled
  PostgreSQL and the rules of `networkPolicy.egress`. MCP servers and their authorization servers are reached only through
  the way out. List an external PostgreSQL, Valkey, vault or OTLP collector in `networkPolicy.egress`.

## 0.15.0

### Minor Changes

- 0550efb: The gateway connects to no URL a tenant entered. Every request to an MCP server (discovery, definition checks,
  `tools/call` with its streamed answer) and to the authorization server of a target system goes through the way out of
  the platform's gateway, with the gateway's JWT for the tenant (`audience=gateway`). The way out refuses loopback,
  metadata, cluster and blocked addresses and presents the tenant's client certificate to a server that asks for one, so
  servers that require mutual TLS can be registered. The new required setting `wayOut.url` names it:
  `https://<release>-service-gateway-way-out:3001` in the chart, `https://gateway:3001` in Compose. The gateway's own
  address guard is gone: remove `upstream.protectedHosts`, `upstream.allowLoopback`, `upstream.addressRefresh`,
  `upstream.nat64Prefixes` and `connections.allowedHosts`; `/health/ready` no longer reports `upstream:protected-hosts`,
  and the chart no longer renders the headless Services `<release>-fundus-mcp-gateway-replicas` and
  `-platform-replicas`. A refused address is still `upstream_address_forbidden` (`server_url_refused` at registration) and
  `oauth_url_forbidden`; a way out that cannot be reached is `503` `upstream_guard_unavailable`. In Compose the MCP
  gateway's networks are `internal`.

## 0.14.0

### Minor Changes

- 8f08fc2: Health and version moved below the API and answer JSON:API, as every service of the stack (`@fundusstack/server` 0.18):
  `GET /api/mcp-gateway/v1/health/live` and `…/health/ready` answer the resource `health-checks` `live` and `ready`
  (`status`, `checks`), a failing readiness check is `503` with one error `unavailable` per check and every check in
  `meta.checks`, and `GET /api/mcp-gateway/v1/version` answers the resource `versions` (`name`, `version`,
  `apiVersions`). `/health/live`, `/health/ready` and `/version` are gone: the image's health check, the chart's probes and
  `helm test` use the new paths; point your own probes there.

## 0.13.1

### Patch Changes

- 14dc9b3: The service's image no longer holds or serves the console module below `/module/`: the image `module-mcp-gateway`
  serves it, and `module.url` names that image's Service.

## 0.13.0

### Minor Changes

- f034bfb: The gateway ships as two images. The service is published as `ghcr.io/funduslabs/service-mcp-gateway` (formerly
  `ghcr.io/funduslabs/fundus-mcp-gateway`), and the console module as `ghcr.io/funduslabs/module-mcp-gateway`. Each has
  its own version, its own chart (`module-mcp-gateway`, a dependency of `fundus-mcp-gateway`) and its own Compose service
  (`mcp-gateway-module`), over mutual TLS with the internal authority. The product's `module.url` is now the module's
  Service: `https://<release>-module-mcp-gateway:8080` in the chart, `https://mcp-gateway-module:8080` in Compose. Add
  `<release>-module-mcp-gateway` to `upstream.protectedHosts`. Compose needs a certificate for the module: run
  `./generate-certificates.sh`.

## 0.12.0

### Minor Changes

- 536b4b8: Re-identifying and connecting an account are rights only people hold, enforced by the platform (FUN-272): the manifest marks `mcp-gateway.reidentify_audit` and the new `mcp-gateway.connect_accounts` with `isPeopleOnly`, and the gateway no longer compares the kind of principal. A service account, which can hold neither, gets `403` `permission_missing` instead of `person_required` or `connection_needs_user`. Starting and completing a connection now need `mcp-gateway.connect_accounts` besides `mcp-gateway.use`: give it to the people who connect their own accounts (for example through the role `member`). `permissions.connectAccounts` names it.
- b5a6d30: The gateway runs on the platform 0.36 (FUN-272): its manifest requires `^0.36`, and the Compose bundle and the Helm chart run `service-platform` 0.36.0, `service-gateway` 0.36.0 and `app-platform` 0.15.9 (chart `fundus-platform` 0.36.0), pinned by digest. The host page now comes from `app-platform`, which serves it over mutual TLS to the platform's gateway alone: Compose replaces the one-shot `host-page` with the service `app-platform` (its certificate from `./generate-certificates.sh`, run it again; the network `host`, 10.89.255.0/24), the platform's gateway gets `appPlatformUrl`, and the chart no longer sets `service-platform.hostPage`. `platform.http.behindGateway` is gone from the bundle's `fundus.config.yaml`. The console is built with `@fundusstack/module-sdk` 0.36.0 and `@fundusstack/ui` 3.1.5, which `app-platform` 0.15.9 shares.

### Patch Changes

- Updated dependencies [536b4b8]
  - @fundusstack/mcp-gateway-contracts@0.8.0
  - @fundusstack/mcp-gateway-authz@0.0.0

## 0.11.6

### Patch Changes

- ceb0975: The MCP endpoint, the platform events, the start, the readiness checks, the secrets and the background workers report their failures as results, and the temporary throwing bridges of the earlier parts are gone (FUN-261 part D). Only a route, a middleware file or the plugin throws, and a callback that a stack interface wants rejecting goes through `rejectedValueOf`. Every answer keeps its status and code, the MCP endpoint's JSON-RPC errors included.

## 0.11.5

### Patch Changes

- 95b60c2: The SDK returns results instead of throwing (FUN-261 part E), on `@fundusstack/api-client` 0.3. Every resource method returns an `IResult` of `@fundusstack/core` whose error is an `ApiError` (`code`, `detail`, `status`, `errors`, `retryAfter`); `list()` yields one result per item, and `collect(list())` gives them all or the error. `bearerToken` returns the transport as a result (`bad_request` for an empty token), and a token function that throws fails the request with `unauthenticated`. A refused tenant URL no longer throws when the client is created: every request of that client fails with `bad_request` (or `forbidden` for another origin than a module's page), and so does a request for another origin. The React hooks unwrap the results inside their query functions; `valueOrThrow` (from `@fundusstack/mcp-gateway-sdk/react`) does the same for your own `queryFn` and `mutationFn`, throwing an `Error` whose `cause` is the `ApiError`, and `apiErrorOf(query.error)` reads it back. A hook without a `McpGatewayClientProvider` fails its query with `internal` instead of throwing while it renders.

  The console reads refusals from the `ApiError`, with the same messages and field pointers. The gateway's client for upstream MCP servers reports failures as results with the same upstream codes, statuses and details; the MCP endpoint answers as before.

## 0.11.4

### Patch Changes

- 5832688: The permissions, kill switches, virtual servers, audit and connections operations report failures as results (FUN-261 part B). A virtual server is written before its tools are checked, and a refused tool rolls it back. Every answer keeps its status and code.
- c52abf5: The servers, approvals, re-identifications, catalog, templates and `GET /v1/me` operations report failures as results (FUN-261 part C). Every answer keeps its status and code. An invalid catalog template still stops the start.

## 0.11.3

### Patch Changes

- 8d0363c: `/health/ready` waits for the address guard of upstream calls: the new check `upstream:protected-hosts` passes once every protected host (database, Valkey, platform, transit server, `upstream.protectedHosts`) has been resolved once. Before, a replica reported ready while the guard still refused every upstream call with `503` `upstream_guard_unavailable`, so a server registered right after a rollout failed. A protected host that never resolves keeps the replica not ready.

## 0.11.2

### Patch Changes

- 8578dd9: The gateway's transactions roll back when their work returns an error instead of throwing one (FUN-261 part A). The base layer (permission checks, the relationship outbox, tenant snapshots) and the gateway and overview operations report failures as results. Every answer keeps its status and code.

## 0.11.1

### Patch Changes

- b769d98: The image `fundus-mcp-gateway` and the chart `fundus-mcp-gateway` are signed keyless with cosign and carry a SLSA build provenance; the chart's README describes how to verify them.

## 0.11.0

### Minor Changes

- 253af57: The audit log tells MCP clients apart by a pseudonymous label (FUN-187). Every client of a tenant gets a stable label, `Client 1`, `Client 2`, …, in the order it first appeared (table `audit_client`; the migration numbers the clients of the records written so far). Audit records carry it as `client` in the list, the detail and the JSON export, the list and the export filter by it with `filter[client]`, and the OCSF export names it as `src_endpoint.name` (`none` without a client) instead of the constant `mcp-client`. The client's id and registered name stay hidden: the reveal of a re-identification answers the label with them (`meta.identity.clients[].client`). The SDK types and checks `client` and filters by it; the console shows the client in the table and the details and filters by its label.

## 0.10.0

### Minor Changes

- 8999bca: **Breaking (chart):** the chart fundus-mcp-gateway depends on fundus-platform 0.23.0, which runs the platform's published images `service-platform` 0.23.0, `service-gateway` 0.23.0 and `app-platform` 0.13.0, pinned by version and digest in the chart's values. The platform's values move under `fundus-platform.service-platform` (`products.mcp-gateway`, `internalSubscribers.mcp-gateway`, `config.sections.products.mcp-gateway`, `extraEnv`, …), `global.fundus.clusterNetworks` is required, and `fundus-platform.secrets.existingSecret` and `mtls.*` are `global.fundus.secretName` and `global.fundus.mtls.*`. `tls.enabled` is on by default and must match `global.fundus.mtls.enabled`; the section's defaults set `platform.internalUrl` (`https://<release>-service-platform:3000`) and `http.tls`, `upstream.protectedHosts` names the Services of `service-platform`, `service-gateway` and `app-platform`, and the gateway's pods carry `app.kubernetes.io/part-of: fundus`, which the platform's NetworkPolicy admits. `networkPolicy.gatewayPodLabels` defaults to the release's `service-gateway`, and `helm test` checks the platform's gateway too.
- b54493c: **Breaking:** the manifest requires platform `^0.23`. The platform reads the range as npm reads a caret range, so `^0.15` made `service-platform` 0.23.0 mark the gateway incompatible; the gateway's deployments run and are tested with the platform 0.23.0 (`service-platform`, `service-gateway` and `app-platform` 0.13.0).

## 0.9.0

### Minor Changes

- 3eb5698: The gateway no longer sends the JWT it received to the platform (policy § 9.7). For the caller of a request it exchanges that JWT for one of the platform (`token-exchange`) and reuses the exchanged token for the same tenant and principal until shortly before it expires; decisions are never cached. The exchanged token is kept per receiver, tenant, `sub`, `act`, `client_id` and `scope`, until 10 s before the received JWT's `exp`, dropped on a `401` of the platform, and for at most `platform.callerTokenCacheSize` callers (default 10000); no token is logged. Its own work (events, relationships, deletions, questions about other subjects) uses client credentials of its service account. `platform.tenancy` is gone: the same configuration serves one tenant or many, and a JWT is accepted only from the issuer of the tenant origin the request came through. A static secret without `tenantIds` serves every tenant; a Vault or Key Vault that names several tenants still needs `{tenantId}` in its prefix, and `tenants: "*"` shares its secrets with every tenant on purpose. Remove `platform.tenancy` from `fundus.config.yaml`; it is ignored.

## 0.8.0

### Minor Changes

- a59dbaa: **Breaking (chart):** the chart fundus-mcp-gateway depends on fundus-platform 0.15.0. The gateway is registered without plans and subscribes to the platform's events as an internal subscriber (`fundus-platform.internalSubscribers.mcp-gateway`, signed with the Secret's new `webhook-secret`); `tls` serves it over mutual TLS with a cert-manager Certificate of the platform's internal authority (or `tls.existingSecret`) and checks that its section names the mounted files and the platform's internal address. The section's `platform.tenancy` is no longer checked against the platform, `audit.pseudonymKeys` and the Secret's `pseudonym-key-v1` are gone, `helm test` checks the gateway's Service, and `networkPolicy.gatewayPodLabels` admits the platform's gateway.
- b6733be: **Breaking:** the gateway runs on the `@fundusstack` stack (`@fundusstack/server` 0.11, `@fundusstack/platform-sdk` 0.12, `@fundusstack/secrets` 0.8, …) and needs a platform that issues RFC 9068 JWTs, which it verifies against the tenant origin the platform proxy forwards. Licences are gone: whether a tenant has the gateway is the platform's data. An existing database must be created anew, for the new pseudonym keys and because outbox ids are UUIDs now.

  - `keyManagement` is required. `audit.pseudonymKeys` is removed: the gateway generates a pseudonym key per tenant and stores it encrypted with the tenant's data key.
  - The webhook takes the platform's plain event envelope and handles `platform.user.deleted`, `platform.user.deactivated`, `platform.tenant.purge_due` and `platform.product.purge_due`; subscribe the gateway to `platform.user.*`, `platform.tenant.purge_due` and `platform.product.*`. The `license.*` events are no longer handled, and nothing pauses the definition checks.
  - `/fundus-manifest.json` is removed; the platform reads `/.well-known/fundus-manifest`.
  - The platform's ids are UUIDv7.

- 122d534: The gateway serves mutual TLS with `http.tls` (`tlsFilesSchema` of `@fundusstack/mtls`), as the current platform reaches every product origin over mutual TLS only: HTTPS only, and `403` `forbidden` for a request without a client certificate of the internal authority, except the health checks and the platform's signed deliveries. With `platform.internalUrl` (which needs `http.tls`) every call to the platform, the JWKS, the token endpoint, the outbox and the confirmation of deletions included, goes to the platform's internal address with the same certificate. Without `http.tls` the gateway serves plain HTTP as before.
- e63dea6: **Breaking:** the manifest requires platform `^0.15`: the gateway needs the platform's internal address, the way out of `service-gateway` and `platform.product.purge_due`, which came with 0.14, and is run and tested with fundus-platform 0.15.0.

### Patch Changes

- b813449: A tenant-wide permission is checked from the result of the platform's authorisation API again, so a caller without it gets `403 permission_missing`. Applying the recommended permissions asks whether the grantees belong to the organisation with the gateway's own credential, as the platform requires for a question about another subject. An MCP request without a valid product JWT answers `data.reason` `unauthenticated` again instead of `internal`. The OpenAPI document gives the ids of users, service accounts and teams as UUIDs. The service uses `@fundusstack/pseudonymization` 0.5.1 and the secret providers 0.2.5, which build on `@fundusstack/secrets` 0.8 like the service, so a tenant's pseudonym keys can be decrypted with its data key.
- Updated dependencies [f4fb3e4]
- Updated dependencies [9cfc4b6]
  - @fundusstack/mcp-gateway-contracts@0.7.0
  - @fundusstack/mcp-gateway-authz@0.0.0

## 0.7.0

### Minor Changes

- d5c826b: A pre-registered OAuth client's secret can be stored in the gateway instead of referenced in a vault: `PATCH /v1/servers/{id}/credentials` takes `oauth.clientSecret` (with `issuer` and `clientId`, instead of `clientSecretReference`). The gateway encrypts it with the data key of the tenant, bound to the tenant, issuer and client id, and never answers it; `oauth.clientSecretStored` says whether one is stored. Without `keyManagement` the gateway answers `409` `secret_storage_unavailable`. A new OAuth configuration without the secret removes it. The SDK sends `clientSecret` in `ServerOAuthChanges` and reads `clientSecretStored`, `false` from a gateway that answers none.

## 0.6.0

### Minor Changes

- cf8b6d3: **Breaking for installations without `keyManagement`:** people's OAuth tokens and the secrets of clients the gateway registers are encrypted with the data key of their tenant, like every stored secret, so connecting an account needs `keyManagement` (the Compose bundle and the chart configure it). Without it, `POST /v1/connection-authorizations` answers `409` `connections_unavailable` saying so.

  `connections.encryptionKeys` is deprecated: it only decrypts tokens from before data keys. Every start moves them and the registered clients' secrets to the tenant's data key with the same binding and logs `connections moved to data keys`; nobody has to connect again. Remove the key ring once a start moves nothing. A database migration lets the start read which tenants have connections.

  The SDK's generated types carry the new description of `connections_unavailable`.

## 0.5.1

### Patch Changes

- dbbe65a: Stored secrets use `@fundusstack/secrets` 0.7, whose functions return results instead of throwing. A failure still answers with the same error code; its status now comes from the error code registry.
- Updated dependencies [833435e]
  - @fundusstack/mcp-gateway-contracts@0.6.1
  - @fundusstack/mcp-gateway-authz@0.0.0

## 0.5.0

### Minor Changes

- 068be0e: The manifest at `/.well-known/fundus-manifest` no longer has `version`, `module`, `navigation` or `slots`: the platform loads the console's pages and navigation from its module configuration. The image serves the console's build below `/module/` instead of `/module/<version>/`, so the platform's module address of the gateway is `<gateway origin>/module`. The types of `getManifest` in the SDK follow.

### Patch Changes

- e91e5bd: The service holds its earlier manifest, the MCP error codes and the audience of its events itself, and the SpiceDB schema fragment with its object types and permissions comes from the new internal package `@fundusstack/mcp-gateway-authz`. `/fundus-manifest.json` now names the service's version instead of the contracts package's.
- Updated dependencies [068be0e]
- Updated dependencies [e91e5bd]
  - @fundusstack/mcp-gateway-contracts@0.6.0
  - @fundusstack/mcp-gateway-authz@0.0.0

## 0.4.0

### Minor Changes

- 2734258: The gateway writes every event into its outbox in the plain envelope (`id`, `type`, `tenantId`, `occurredAt`, `actor`, `data`, `audience`; no `source`), named `mcp-gateway.<resource>.<event>`, and parses it with the contracts' `eventSchema` first. `x-fundus-events` and the documentation name the new types. The manifest at `/.well-known/fundus-manifest` no longer has `events`: its notifications name the new types. fundus-platform 0.2 still receives every event under its earlier type (`mcp_gateway.server_registered`), which `/fundus-manifest.json` keeps declaring, until the gateway moves to platform 0.7.
- 765c689: Stores the fixed credential of a server: the credential mode `stored_secret` takes the secret itself in `PATCH /v1/servers/{id}/credentials` (`secret`, write-only; `GET` answers only `secretStored`). The secret is envelope encrypted with `@fundusstack/secrets`: with a data key per tenant (`secrets_data_key`), bound to the server and its URL, and the data keys with the master key of the new `keyManagement` section (key files, also a mounted Kubernetes secret, or the transit engine of OpenBao or HashiCorp Vault). Every replica wraps the data keys with the active master key at start, so a master key rotation encrypts no secret again; the tenant purge deletes the tenant's data keys. The Compose bundle and the chart create a master key at installation (`deploy/secrets/mcp-gateway-master-key` from `generate-env.sh`, the Secret's `master-key-k1`). Building the image needs a read-only npm token of `fundusstack` as the BuildKit secret `npm_read_token`.

### Patch Changes

- Updated dependencies [2734258]
- Updated dependencies [c53774f]
  - @fundusstack/mcp-gateway-contracts@0.5.0

## 0.3.0

### Minor Changes

- e6c3ada: The gateway serves its manifest at `/.well-known/fundus-manifest` (`getManifest`), in the format the platform reads there: `slug`, permissions with `title`, the SpiceDB schema fragment, notifications with English and German templates (a server that waits for approval, changed tool and prompt definitions, a triggered kill switch, a requested re-identification) and the OAuth protected resource `/v1/mcp/{virtualServer}`. `version`, `module`, `navigation` and `slots` stay until the host loads the module configuration, and `events` until the gateway sends events in the plain envelope. `/fundus-manifest.json` (now `getEarlierManifest`, deprecated) still serves the earlier format, which `fundus-platform` 0.2 reads. Permissions are named `mcp-gateway.<name>` in the API document, errors and documentation; the SpiceDB names stay.

### Patch Changes

- Updated dependencies [e6c3ada]
  - @fundusstack/mcp-gateway-contracts@0.4.0

## 0.2.0

### Minor Changes

- 05c0fc8: Bring the operation IDs and the contract values of the HTTP API in line with § 8.3 and § 8.5. **Breaking:** the operations that create or delete are named `create…` and `delete…` (`createServer`, `deleteServer`, `createPermission`, `deletePermission`, `createKillSwitch`, `createGateway`, `createReidentification`, `deleteConnection`, `createConnectionAuthorization`), and `checkToolPermission` is `getToolPermissionCheck`; the SDK methods follow: `servers.create` and `servers.delete`, `permissions.create` and `permissions.delete`, `killSwitches.create`, `gateway.create`, `reidentifications.create`, `connections.create` and `connections.delete`, with the option types `CreateServerOptions`, `CreatePermissionOptions`, `DeletePermissionOptions`, `CreateKillSwitchOptions`, `CreateGatewayOptions` and `CreateConnectionAuthorizationOptions`. Every operation declares exactly one `x-fundus-permission` (`mcp-gateway.<name>` or `mcp_gateway/server#manage`), and the MCP endpoint, the manifest, the receiver of platform events, the audit export and the browser callback of a connection declare their `x-fundus-protocol`. Reading servers and approvals, changing a server and the pending and stopped overviews now check `mcp-gateway.use` as well, and `openapi:check` fails on an operation out of shape.
- 3fb5000: Every operation lies below `/api/mcp-gateway/v1/` or `/.well-known/` (§ 8.2), in the service as at the tenant origin. A request the proxy of `fundus-platform` 0.2 forwards without the prefix (`/v1/…`) gets it back before routing, so both that platform and `service-gateway` reach the same routes. **Breaking:** the MCP endpoint is `/api/mcp-gateway/v1/mcp/{id}` (the virtual server's slug; the manifest's `oauthResources` is `/v1/mcp/{id}`), and the platform delivers its events to `/api/mcp-gateway/v1/webhooks/platform`. The service publishes its OpenAPI document at `/.well-known/fundus-openapi/v1`. The SDK calls the full paths against the tenant origin. `openapi:check` also fails on a path outside the prefix and on a path parameter other than `{id}` or `{<type>Id}`; health, version and the manifest stay at their paths until FUN-250 and FUN-181 move the stack's contract.
- eee6740: Apply the reading and writing rules of § 8.9 and § 8.10 to every operation. Every `GET` accepts `fields[<type>]` for the type it returns. `listTemplates`, `listRecommendedPermissions` and `listWouldBeDenials` are paged with `page[size]` (50, at most 200), `page[after]` and `page[before]`; the SDK reads every page. `GET /v1/connections/{id}` (`getConnection`) returns a connection with its `ETag`, and `POST /v1/reidentifications` takes an `Idempotency-Key` (the SDK's `reidentifications.create(request, { idempotencyKey })`), checking the caller's permissions before a replay. **Breaking:** `DELETE /v1/connections/{id}` requires `If-Match` (`428` without, `412` for a connection that changed), so `connections.delete(id, { ifMatch })` takes the `etag` of the new `connections.get(id)`; `POST /v1/servers/{id}/apply-recommended-permissions` answers `200` with the server instead of `204`, and `servers.applyRecommendedPermissions` returns it. `openapi:check` also fails on a `GET` without `fields[…]`, a list without paging, a `PATCH` or `DELETE` without `If-Match` and a creating `POST` without `Idempotency-Key`.
- 068e3f1: Logs, metrics and traces follow the platform's observability rules: no access log (the trace ID in `traceresponse` is the only correlation ID); log entries carry `service.name`, `service.version`, `traceId`, `spanId` and, inside a request, the caller's `sub`, `tenantId` and `act`; a caught error is logged with its name, code and stack trace only; every `msg` is fixed and single requests log at `debug`. **Breaking:** the metrics are renamed to `fundus.mcp-gateway.authz.duration` and `fundus.mcp-gateway.upstream.duration`, the upstream histogram no longer has the server's id as an attribute, and no response carries `X-Request-Id`. `GET /metrics` is served on `127.0.0.1:9464` without any configuration. Every round of the definition checker and the two sweepers, and every platform event the gateway handles, runs in a span of its own.
- 201736d: Every resource of the gateway has a UUIDv7 as its id (§ 8.7 (1)), declared with `format: uuid` (component `Id`); references to the platform's tenants, users, teams and service accounts keep its ids (`PlatformId`). **Breaking:** `idPrefixes` and `IdPrefix` are removed from the contracts, and the event `data` of the catalogue accepts only UUIDv7s for the gateway's ids. The SDK refuses an id that is no UUIDv7 before it sends a request. Migration `0019_uuid_resource_ids` checks the id of every table of the gateway's resources and does not convert the prefixed ids of earlier versions: it fails on a database that holds them, so create the database anew.

### Patch Changes

- Updated dependencies [3fb5000]
- Updated dependencies [f5f6c87]
- Updated dependencies [201736d]
  - @fundusstack/mcp-gateway-contracts@0.3.0

## 0.1.0

### Minor Changes

- 9de2807: The console manages access: who has access to a server, a tool or a virtual server, with grant (users, teams with or without subteams, service accounts, picked from the platform's directory) and revoke and the template's recommended permissions; "what may this person or team do?" with every tool's decision explained in one sentence; observe mode per server with what enforcement would have blocked and links to the audit records; and kill switches for servers, tools and persons, with a required reason to stop and to lift. The manifest's navigation lists the new area Kill switches (`/kill-switches`, `use_kill_switch`), the global stop.
- 300a7bf: The console's audit explorer: the pseudonymised calls of a time range filtered by decision, virtual server, server, tool and caller, with "why was this blocked?" and the next step per call, the export of the filtered range as JSON or OCSF, and the four-eyes re-identification (request from a call or a pseudonym, an inbox for the second person, one reveal to the requester in a view marked as re-identified).
- 701676d: The console's catalog for business users: search the virtual servers and tools you can use (the others on request, each with why not and the next step), descriptions in English and German, connect your own account where a tool needs it, and set up Claude, Cursor, VS Code or any other MCP client with an install link or a copyable command and configuration. Each catalog tool now names its server (`serverId`), so a personal connection can be started from the catalog. The SDK's catalog now requires `serverId`: use it with a gateway of this release or later.
- e2e5cad: The console's overview starts from questions, not menus: "What was blocked?", "Which clients access which systems?", "What is waiting for me?", "What would enforcement block?" and "Is anything stopped?", each answered from the overview API for the viewers whose permissions it serves, with links into the filtered audit explorer, inboxes, kill switches and blocked servers, and the stop itself for who may use the kill switch.
- df4d3f4: The console manages servers and approvals: a server list with status, owner, tools and last discovery and filters; registration from a catalog template or with the server's details, which shows what the discovery found and the next step; a server page with its overview, tools and their pinned definitions, credential configuration (references only), the virtual servers using it and its approval history; blocking and unblocking with a reason; and the new area Approvals (`/approvals`, `approve_servers`), where approvers approve or reject servers and re-approve changed tool definitions from a readable diff. The manifest's navigation lists Approvals.
- 7d5b7bb: The gateway handles the platform's lifecycle events: `POST /webhooks/platform` receives signed Standard Webhooks (`platform.webhookSecret`), idempotent by `webhook-id`, for tenants that hold the gateway's license. `user.deleted` erases the person (grants revoked, kill switches ended, connections revoked at the target, open re-identifications closed, pseudonym mapping forgotten), `user.deactivated` revokes the person's connections, `license.*` pauses or resumes the tenant's definition checks with its license's access, and `license.data_purge_due` purges the tenant's data once the platform confirms it is due, refusing its requests meanwhile (`503` `tenant_purging`). New event types `mcp_gateway.person_erased`, `mcp_gateway.background_work_paused` and `mcp_gateway.background_work_resumed`.
- eb58a8a: Ship the gateway as the image `ghcr.io/funduslabs/fundus-mcp-gateway`: the service with the console module, non-root, with a health check and OCI labels, and the open-source bundle in `deploy/`.
- a79d9b6: Ship the Helm chart `fundus-mcp-gateway` (`oci://ghcr.io/funduslabs/charts`), released with the image of the same version: several replicas on top of the `fundus-platform` chart, registered as its product, reachable only from the platform, with secrets by reference.
- 2c6f6ca: The service answers the console's question cards with aggregates under `/v1/overview` (denials, usage, pending, stopped); the SDK adds the `overview` resource and its hooks (`useDenialsOverview`, `useUsageOverview`, `usePendingOverview`, `useStoppedOverview`) for the aggregates of the console's overview (FUN-115).
- d214625: Approve servers (FUN-69): registering a server opens an approval request with `@funduslabs/approvals` (one approver, who may be the requester; a registering principal with `mcp_gateway.approve_servers` approves on registration), `GET /v1/approvals`, `GET /v1/approvals/{id}`, `POST /v1/approvals/{id}/approve` and `/reject`, the server statuses `approved`, `rejected` and `blocked` with block and unblock through `PATCH /v1/servers/{id}`, and the table `approvals_request`.
- dfb0e19: Ship the catalog template `atlassian-rovo` for Jira and Confluence through the Atlassian Rovo MCP Server: endpoint `https://mcp.atlassian.com/v2/mcp`, OAuth per person with the authorization server found through the server's protected resource metadata, dynamic client registration and the Jira and Confluence read, search and write scopes, recommended permissions that keep reading (everyone) and writing (selected teams) apart, and English and German descriptions of its tools. Vendor data checked on 2026-12-02.
- 2772dda: Read and export the audit log with `mcp_gateway.read_audit`: `GET /v1/audit-records` with cursor paging, sorting by `startedAt` and filters by time range, decision, reason, outcome, virtual server, server, tool and principal; `GET /v1/audit-records/{id}` with the explanation of the decision ("why was this blocked?": the rule, the permission evaluated and the next step); and `GET /v1/audit-records/export`, which streams a time range as JSON lines of the records or of OCSF 1.10.0 API Activity events and emits `mcp_gateway.audit_records_exported`. Pseudonyms stay pseudonyms; the client and the trace id are never shown or exported.
- 9d11ead: Record every `tools/call` in the audit log: one `audit_record` per call, an `in_flight` record before the upstream request, and a sweeper that finalises lost records as `unknown`. People are named by a pseudonym of `@funduslabs/pseudonymization`, never by their user id. **Breaking configuration:** the section `audit` is required, with `pseudonymKeys` (base64 of 32 random bytes per version, one tenant per entry with `tenancy: multi`) and `erasureJournal` (`url`, `ownerUrl`: a database of its own, outside the gateway's backups). The compose bundle and the Helm chart create both.
- cf033ef: Add the catalog for business users: `GET /v1/catalog/virtual-servers` and `GET /v1/catalog/virtual-servers/{id}` show every holder of `mcp_gateway.use` the virtual servers with the tools of approved servers, their descriptions in English and German, and per tool whether the caller can use it now and why not, whether it needs a personal connection, with `filter[search]` and `filter[isUsable]`. Templates may describe their tools in both languages with `toolDescriptions`.
- f6e6651: The gateway checks every permission itself through the platform's authorisation API. `GET /v1/me`, the catalog, connections and connection authorisations check `mcp_gateway.use` instead of relying on the platform proxy, and document `403`. **Breaking:** single reads of approvals, audit records, kill switches, permissions, tool permission checks, servers and their tools, virtual servers and re-identifications, and the approval, rejection and reveal of a re-identification, answer `403` `permission_missing` (`person_required` for a service account on a re-identification) to a caller without their tenant-wide permission, before the resource is looked up, instead of `404`; and the lists and overviews of approvals, audit records (and their export), kill switches, permissions, re-identifications, servers and virtual servers answer `403` `permission_missing` to a caller who holds none of their permissions instead of an empty answer. A client acting for a person may now take part in a re-identification when the person holds the permissions. A kill switch is decided by the SpiceDB check alone: `tools/list` and the catalog hide what `tool#available` denies, a call's outcome is withheld when `tool#admit` no longer holds after the upstream call, and PostgreSQL only tells a refusal as a stop, so a kill switch whose trigger answered `503` stops nothing until the outbox has applied it.
- 360ab58: Add `GET /v1/catalog/virtual-servers/{id}/client-setup` (`getClientSetup`): for every virtual server of the catalog, its MCP URL at the tenant origin and ready configuration for Claude, Cursor, VS Code and other MCP clients, with a command and an install link where the client has one, and no secret.
- eedfc9d: Stop a server, a tool or a person at once with a kill switch: `POST /v1/kill-switches`, `GET /v1/kill-switches`, `GET /v1/kill-switches/{id}` and `POST /v1/kill-switches/{id}/release`, each with a reason, and the table `kill_switches_switch`; the trigger and the release answer once SpiceDB applied them, and `tools/call`, `tools/list` and the catalog refuse or leave out a stopped tool or server from PostgreSQL, with `-31003` `stopped`.
- 13d61c5: Add the MCP endpoint `POST /mcp/{virtualServer}` (operation `callMcp`): MCP 2026-07-28 over Streamable HTTP with the protocol header checks, one JSON-RPC message per request, JSON or event-stream responses, the virtual server resolved by slug in the caller's tenant, `gateway#admitted` on every request and `server/discover`; refusals are JSON-RPC errors. New setting `mcp.requestBodyLimit` (1 MiB).
- d309870: "My connections": `GET /v1/connections` lists the caller's own connections to target systems with their server, `status` (`active`, or `broken` when the person has to connect again), when they connected and when the gateway last sent the token (`lastUsedAt`, new column `connections_connection.last_used_at`), never a token. `DELETE /v1/connections/{id}` revokes one: the grant is revoked at the target where it offers revocation (RFC 7009), the encrypted tokens are deleted also when the target does not answer, and `mcp_gateway.connection_revoked` names the person by pseudonym; the next call is refused with the link to connect again. Another person's connection is `404`. The console's "My connections" page lists the connections, revokes them after a confirmation and connects a broken one again.
- 86cd8f2: **Breaking:** a call writes no event. `tools/call` leaves its audit record only, allowed, refused or observed, and the sweeper finalises a lost record as `unknown` without one; nothing reaches the outbox, the platform or a tenant webhook per call. `POST /mcp/{virtualServer}` declares `x-fundus-events: []`. Forward calls to a SIEM by exporting the audit log as JSON or OCSF (`.docs/siem-export.md`, formerly `.docs/siem-forwarding.md`). The console refreshes the audit log and the overview's counts when its window gets the focus back.
- 73bda30: People connect their own accounts at the target systems of `oauth_per_person` servers: `POST /v1/connection-authorizations` starts the authorization (discovery from the server's Protected Resource Metadata, Dynamic Client Registration or a configured client, PKCE, resource indicator), `GET /v1/connection-authorizations/callback/{serverId}` stores the tokens encrypted with the new `connections.encryptionKeys` and returns to "My connections", with `mcp_gateway.connection_created`. `tools/call` sends the caller's access token, renewed before it expires; a call without a connection answers `-31004` with the link to connect, and a connection the target no longer renews is removed with `mcp_gateway.connection_revoked`. The registering person's connection discovers a server waiting with `connect_account` and lists its tools in the definition checks. `server-credentials` gains `oauth` (issuer, pre-registered client by secret reference, scopes, callback URL), filled from a catalog template's OAuth setup at registration, and the catalog shows `connected` for a person's connected servers. The console's "My connections" page connects the account for the server a refused call links to and shows how the last connection ended. A tool list that repeats the credential it was sent is not stored.
- 489e6d5: Observe mode per server: `PATCH /v1/servers/{id}` with `observed` on its own (`mcp_gateway/server#approve`) writes `server#observed` and emits `mcp_gateway.server_observe_mode_changed`. Ungranted calls of an observed server go through and are recorded as would-be denials, while approval and every kill switch stay enforced. Switching back to enforcing denies the next call at once, because the call path, `tools/list`, the catalog and the permission check also ask PostgreSQL. `GET /v1/would-be-denials` (`mcp_gateway.read_audit`) counts what enforcement would have blocked in a time range, per tool or server. Migration `0013_observe_mode` adds `servers_server.observed` and a partial index on `audit_record`.
- 72d2386: Grant and revoke access to servers and tools per user, service account and team in SpiceDB: `POST`, `GET` and `DELETE /v1/permissions`, `GET /v1/tools/{id}/permission-check` and the table `permissions_grant`; a grant or revocation answers once SpiceDB applied it.
- 1d25e05: Four-eyes re-identification of a pseudonymised person in the audit log (FUN-84): `POST /v1/reidentifications` cites audit records of one pseudonym with a reason, a second person approves or rejects with a comment (`/approve`, `/reject`, through `@funduslabs/approvals`), and the requester reveals the identity once within `audit.reidentification.revealWindowHours` (`/reveal`, through `@funduslabs/pseudonymization`); `GET /v1/reidentifications` and `/{id}`. A sweeper closes requests nobody decided within 7 days and approvals nobody revealed; after a restore, `audit.reidentification.restoredAt` closes every earlier one as `restored`. Tables `reidentifications_request` and `reidentifications_deadline`; `approvals_request` gains `expires_at` and the subject type `pseudonym`, whose requests `/v1/approvals` never shows.
- 5d1bb01: Resolve server credentials through HashiCorp Vault and Azure Key Vault: `secrets.vault` and `secrets.azureKeyVault` of `fundus.config.yaml` register `@funduslabs/secrets-vault` and `@funduslabs/secrets-azure-key-vault` at start (a `static` entry of a served scheme, or a vault open to every tenant without a `{tenantId}` prefix in `multi` tenancy, stops the start). A `dynamic_secret` server gets a new Vault secret for every discovery, definition check and `tools/call`, renewed while the upstream request runs and revoked when it is over; its reference must name a `dynamic` mount and a `secret_reference` none (`422` `secret_kind_mismatch`). A credential the gateway cannot get is `-31004` `credential_unavailable` with the provider's code and the next step. `/health/ready` reports `vault:connection` and `azure-key-vault:connection`.
- 494b52d: Configure the credential of a `secret_reference` or `dynamic_secret` server as a secret reference (`GET`/`PATCH /v1/servers/{id}/credentials`, `server#manage`), sent upstream as `Authorization: Bearer` or in a named header. The reference is resolved through `@funduslabs/secrets` providers from `secrets` of `fundus.config.yaml` (a `static` provider until Vault and Azure Key Vault are wired) for every discovery, definition check and `tools/call` (`-31004` `credential_unavailable` when it is missing or does not resolve), never stored, logged or answered; a new URL removes the configuration; a server waiting for its credential is discovered with it and waits for approval. Emits `mcp_gateway.server_credentials_changed`.
- b88ce3c: Blocking or unblocking a server takes an optional `reason` (`PATCH /v1/servers/{id}` with `status` and `reason`), which the server keeps as the new attribute `statusReason` until its status changes otherwise. The events carry no reason.
- 7407db9: Register and manage remote MCP servers with a first tool discovery: `POST`, `GET`, `PATCH` and `DELETE /v1/servers` and `GET /v1/servers/{id}/tools`, the tables `servers_server` and `servers_tool`, and the setting `upstream.discoveryTimeout`.
- 2169331: The opt-in catalog template `microsoft-365` for Microsoft's Work IQ MCP server (`.docs/templates/microsoft-365.json`, listed in `templates.files`): per-person OAuth with a pre-registered Entra app at the tenant's authority (the registration asks for the tenant ID), recommended read and write permissions, and English and German descriptions of the server and its tools (.docs/templates/microsoft-365.md). A template's fixed OAuth issuer may now have variables of its own.
- 8eba0a3: Catalog templates: `GET /v1/templates` and `GET /v1/templates/{id}`, registering a server from a template with `POST /v1/servers`, `GET /v1/servers/{id}/recommended-permissions` and `POST /v1/servers/{id}/apply-recommended-permissions`, the setting `templates.files` and the columns `template_id` and `template_version` of `servers_server`.
- 275fdc5: Serve `tools/call` on the MCP endpoint: the exposed name is resolved through the virtual server's stored mapping, unavailable tools are refused (`-32602`, `-31002`, `-31003`, `-31005`), `tool#admit` is enforced (`-31001`), `Mcp-Param-*` headers (MCP 2026-07-28) and arguments are checked against the pinned input schema (Ajv in worker threads with a one-second deadline), and the call is forwarded through the upstream client with its timeout, size limit, progress token and trace. A forwarded call always answers as an event stream with keep-alive comments and relayed progress; a client that goes away cancels the upstream request; upstream failures are mapped to `-31004` to `-31007`. Seams for credentials and the audit record follow in their own work. New setting `mcp.streamHeartbeat` (15 s); new runtime dependency `ajv`.
- ad9e035: Pin every tool definition by a hash and re-approve changes per tool: approving a server pins its tools' definitions; a periodic check (`definitionChecks`, every 5 minutes by default) lists the tools of every approved or blocked server again and withholds a changed or added tool until its own approval request (`subjectType: tools`, with the diff of its definition) is approved, while the rest of the server keeps working. A removed tool is deleted with its relationships. Emits `mcp_gateway.tool_definition_changed`, `mcp_gateway.tool_approved` and `mcp_gateway.tool_rejected`; tools show their `status`, `definitionHash` and `approvedDefinitionHash`.
- fd30509: Serve `tools/list` on the MCP endpoint: the approved, pinned definitions of a virtual server's tools from PostgreSQL under their namespaced names, only those the caller is admitted to (`tool#admit`), without blocked servers or tools awaiting re-approval, in pages of about 1 MiB of definitions (at least one tool each); a server whose definitions could not be checked for two intervals is left out and named in `_meta["io.github.funduslabs/unavailableServers"]`. `server/discover` announces `tools`. Definition checks record `mcp_gateway.upstream.duration` per upstream server.
- 37112e3: Add virtual servers, which bundle tools of several approved servers under one MCP URL: `POST`, `GET`, `PATCH` and `DELETE /v1/virtual-servers`, the tables `virtual_servers_server` and `virtual_servers_tool`, and the events `mcp_gateway.virtual_server_created`, `_updated` and `_deleted`.

### Patch Changes

- 40b2219: The compose bundle and the Helm chart run `fundus-platform` 0.2.2, whose console has the organisation screens the operator guide uses (products and licenses, roles, webhooks). `check-health.sh` names a replica that is not in every network of its service.
- cd343cf: Comments, descriptions of the API and guides no longer cite internal decision records.
- 016b1fb: The console loads again on `fundus-platform` 0.2.2, which the bundle and the Helm chart run. That platform shares `@funduslabs/module-sdk` 0.3.0 as a singleton, while the console was built against 0.2.0 and required `^0.2.0`, so every console page answered "MCP Gateway is unavailable". The console is now built against 0.3.0, so its pages need `fundus-platform` 0.2.2 or a later 0.2.x. On 0.2.0 and 0.2.1 the platform reports the console as unavailable, while the API and the MCP endpoint are unchanged. `requiredPlatformVersion` stays `^0.2`, since the manifest names a minor only. The contracts patch gives the rebuilt console a new versioned path.
- 35c1357: `deploy/demo` starts the bundle as a local demo with stub MCP servers, a stub OAuth target and a webhook receiver, and fills it through the platform's and the gateway's APIs: a tenant with an owner, an administrator, two people and a team, servers in every state (pending, approved, blocked, a changed tool awaiting re-approval) and from the catalog templates, two virtual servers with grants, observe mode, a kill switch, a connected account, a few hundred tool calls and a pending re-identification (`demo/up.sh`, `demo/down.sh`, `demo/reset.sh`). `generate-env.sh` takes the file to write as an optional argument.
- 7c8dd8a: The one-second deadline of an argument validation starts once its worker has loaded the validator, so a busy host no longer refuses the first calls of a new worker with `arguments_unchecked`; a worker that does not load within 10 s still refuses them.
- 695263e: Approving a server or tool and stopping a server or tool write their relationship to the tenant's gateway instead of the wildcard subjects `user:*` and `service_account:*`, which the platform refuses, so on a real platform the approval reaches SpiceDB and the tools can be granted and listed (FUN-88, FUN-107). Migration 0018 sets aside every relationship write still pending, queues pending revocations and kill switch releases again first, and then every relationship the gateway writes from what PostgreSQL holds (the gateway's, servers' and tools' links, approvals, kill switches, observe mode and grants).
- Updated dependencies [cd343cf]
- Updated dependencies [9de2807]
- Updated dependencies [300a7bf]
- Updated dependencies [701676d]
- Updated dependencies [016b1fb]
- Updated dependencies [622f521]
- Updated dependencies [e2e5cad]
- Updated dependencies [df4d3f4]
- Updated dependencies [de23250]
- Updated dependencies [73bda30]
- Updated dependencies [d7f5165]
- Updated dependencies [7d5b7bb]
- Updated dependencies [ad9e035]
- Updated dependencies [a3d8b59]
- Updated dependencies [695263e]
- Updated dependencies [8deabe7]
- Updated dependencies [13d61c5]
  - @funduslabs/mcp-gateway-contracts@0.2.0
