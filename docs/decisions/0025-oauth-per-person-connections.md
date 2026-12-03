# 0025: OAuth per person: connections to target systems

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0002](./0002-mcp-proxy-design.md) §4.3, §6.3, §6.5, §9,
  [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §2.4,
  [ADR 0008](./0008-server-registration-and-tool-discovery.md),
  [ADR 0014](./0014-catalog-api.md) §5,
  [ADR 0017](./0017-tool-call-forwarding.md) §2,
  [ADR 0019](./0019-server-credentials.md),
  `@funduslabs/secrets` (`createOAuthConnectionClient`, fundusstack ADR 0015)
- Amends: [ADR 0019](./0019-server-credentials.md) §2 (an `oauth_per_person`
  server has a configuration too), [ADR 0017](./0017-tool-call-forwarding.md)
  §2.3 (`oauth_per_person` servers are called with the person's token),
  [ADR 0010](./0010-catalog-templates.md) §2 (a template's OAuth setup is
  used at registration)

## Context

Without the gateway, people connect Jira or Microsoft 365 with personal
tokens kept on their laptops. FUN-82 lets each person connect their own
account to a target system once, through the gateway: the gateway keeps the
refresh token encrypted, renews access tokens and sends the person's token
on their calls. A server registered with the credential mode
`oauth_per_person` (ADR 0019 §1) has had no way to be called so far
(`-31004` `connection_missing` for everyone).

`@funduslabs/secrets` provides the OAuth client: discovery of the target's
authorization server (RFC 9728, RFC 8414), client registration (RFC 7591),
the code flow with PKCE and a `state` bound to the person, refresh with
rotation and revocation. It is stateless: the product stores the target, the
client and the grant, and supplies the egress policy, the callback URL, a
session binding and the single use of a `state`.

Open questions of the ticket: where the configuration of the target lives,
what the start of a connection is in the API, how the callback reaches the
gateway, what a "broken" connection is, how a missing connection reaches the
MCP client, and whose connection the definition checks of such a server use.

## Decision

1. **Configuration on `server-credentials`.** An `oauth_per_person` server's
   configuration is the `oauth` attribute of its `server-credentials`
   resource (ADR 0019 §2), with the same `ETag`, `If-Match`, permission
   (`server#manage`) and event (`mcp_gateway.server_credentials_changed`,
   `credentialKind` `personal`). Nothing has to be configured: by default the
   gateway discovers the authorization server from the server's Protected
   Resource Metadata and registers a client there (Dynamic Client
   Registration). `oauth` can set
   - `issuer`: the authorization server, for a target without resource
     metadata (no resource indicator is sent then);
   - `clientId`, `clientSecretReference` and `tokenEndpointAuthMethod`: a
     client registered at the target beforehand, its secret as a secret
     reference resolved for the tenant (ADR 0019 §4), never a value. A
     client with a secret needs `issuer`: the secret goes only to the
     authorization server the administrator named, never to one the
     server's metadata names, and a target whose metadata names another
     issuer is refused;
   - `scopes`: the scopes to ask for, the target's otherwise.

   `oauth.redirectUri` is read-only: the callback URL to register with a
   pre-registered client. A `PATCH` gives either `reference` (secret modes)
   or `oauth` (OAuth per person); the other mode is `409`
   `credentials_not_configurable`. Stored in `servers_server`
   (`oauth_issuer`, `oauth_client_id`, `oauth_client_secret_reference`,
   `oauth_client_auth_method`, `oauth_scopes`). No new approval (ADR 0019
   §7). A server registered from a catalog template takes the template's
   fixed issuer (its placeholders filled) and scopes (ADR 0010 §2). The
   OAuth client does not offer Client ID Metadata Documents, so a template's
   `client_id_metadata_document` target is registered dynamically where it
   offers that; a `pre_registered` one needs a configured client.

2. **The target is discovered once per server and configuration.** The
   discovered authorization server and the client (pre-registered or
   registered by the gateway, its secret encrypted) are kept in
   `connections_target`, one row per server, together with the server's URL,
   the configuration's time and the redirect URI they were made for. A new
   URL or configuration makes the row stale; the next connection discovers
   and registers again. The redirect URI is the tenant origin's
   `/api/mcp-gateway/v1/connection-authorizations/callback/{serverId}`,
   unique per server, so a callback mixed up between targets is refused even
   by authorization servers without `iss` (RFC 9207).
3. **Starting a connection is its own resource.**
   `POST /v1/connection-authorizations` with a `serverId` creates a
   `connection-authorizations` resource: its `authorizationUrl` and when it
   expires (`connections.authorizationTtl`, 10 minutes). The console sends the
   browser there. A connection (`connections`, listed and revoked by FUN-109)
   exists only once the person authorized, so the `connections` collection
   never holds a half-made connection. Who may start one: holders of
   `mcp_gateway.use` for an `approved` server, and the registering person for
   a server they registered that is not `rejected` (so a server waiting in
   `discovery_pending` with `connect_account` can be discovered). Any other
   server is `404`, one of another mode `409` `connection_not_required`.
   Only users connect accounts: a service account cannot authorize in a
   browser and is refused with `403` `connection_needs_user`.
4. **The callback is an ordinary operation behind the platform.** `GET
   /v1/connection-authorizations/callback/{serverId}` is reached through the
   platform proxy with the person's session like every other request, so the
   gateway knows who completes it (`state` must have been issued to that
   tenant and principal). An authorization is bound to the server's URL and
   OAuth configuration at its start and completes only while the server
   keeps both, even when the target found again has the same issuer and
   client. It answers `303` to the console's "My connections"
   page (`/mcp-gateway/connections`) with `connected=<serverId>` or
   `error=<code>` (the codes of `@funduslabs/secrets`, never a description of
   the target). The `state` is usable once: the authorization's row is
   deleted when the code is exchanged. The OAuth client wants a value only
   the browser session holds (`sessionBinding`); the product JWT carries no
   session id, so the binding is the tenant, the principal and the server.
   A session claim in the product JWT would make it stronger (a platform
   follow-up).
5. **A connection is a usable grant.** `connections_connection` holds one row
   per tenant, person and server: the access and refresh token encrypted with
   the key ring `connections.encryptionKeys` and bound to tenant, person,
   issuer, client and the row (associated data of `@funduslabs/secrets`),
   when the access token expires, the granted scopes, and the server URL,
   issuer and client it was made for. Connecting again replaces the grant.
   There is no "broken" state: a refresh the target refuses
   (`oauth_grant_invalid`) removes the connection with
   `mcp_gateway.connection_revoked` by the gateway, and the person connects
   again. A connection made for another URL, issuer or client than the
   server's current target is not used; the callback stores a grant only
   while the server (locked) still has the URL and configuration the
   authorization was made for, and a pending discovery sends the new token
   only to that URL. Renewing an access token and marking a rejected one
   expired keep the same connection: they are bookkeeping of its grant,
   not state changes of the `connections` resource, and emit no event.
6. **Calls use the person's token** (ADR 0017 §2.3). The credential step
   reads the caller's connection, refreshes the access token when it expires
   within 30 seconds (or has expired) under a row lock, so concurrent calls
   refresh once and every refresh's rotated grant is stored, and sends
   `Authorization: Bearer <token>`. The token is used for that upstream
   request only and is never logged, answered or put in an event.
7. **No dead end when the connection is missing** (ADR 0002 §6.5, §9). A call
   without a usable connection, or whose token the target rejects (`401`), is
   `-31004` `connection_missing` with `data.url` the console's "My
   connections" page for that server, absolute on the tenant origin. A
   rejected token is marked expired, so the next call refreshes it first.
   The upstream server is not called without a token. A grant the key ring
   no longer decrypts is a missing connection too; any other failure of the
   credential step is `-31005`; either way the call is recorded. URL-mode elicitation
   (ADR 0002 §6.5) needs multi-round-trip requests, which the gateway does
   not build yet (ADR 0017 §2); until then every client gets the error.
8. **Pending discovery.** When the person who registered a server waiting
   with `connect_account` connects, the gateway discovers its tools with that
   person's token, as a configured credential does (ADR 0019 §5): the server
   becomes `pending_approval` with an approval request ("The registering
   person connected their account.") and its definition checks start. A
   failed discovery leaves the server waiting; the connection stays.
9. **Definition checks use the registering person's connection** (ADR 0002
   §4.3: the discovery credential is set at registration). Without a usable
   connection a check of such a server lists without a token; a server that
   wants one then fails its checks and stops serving its tools after two
   intervals (ADR 0002 §4.4) until that person connects again.
10. **Events.** `mcp_gateway.connection_created` on every completed
    authorization, with the person as a pseudonym (ADR 0003 §2.4);
    `mcp_gateway.connection_revoked` by the gateway when a refresh is
    refused. `data` holds the server only, never the connection's id.
11. **Egress.** Requests to the target's authorization server follow the
    rules of `@funduslabs/secrets`: HTTPS, no redirects, no internal
    addresses (checked on the resolved addresses before the request), a
    timeout. The gateway's own hosts (ADR 0002 §6.4) are refused by name.
    `upstream.allowLoopback` admits loopback for development and tests, as
    for upstream servers, and none of the gateway's other hosts.
    `connections.allowedHosts` limits the authorization servers to a list
    of host names; with it (or an egress proxy) a host name that resolves
    to an internal address only after the check cannot be reached, as the
    OAuth client's documentation recommends. The OAuth client takes no dialer, so the check is
    not on the exact address dialled as for upstream servers (ADR 0002
    §6.4); a checked connection for it belongs in `@funduslabs/secrets`
    (follow-up).
12. **The key ring is optional.** Without `connections.encryptionKeys`
    nobody can connect (`409` `connections_unavailable`) and calls to
    `oauth_per_person` servers answer `-31004` asking an administrator to
    configure it. The bundle generates one; the Helm chart leaves it to
    the operator (a Secret's key through `extraEnv`), as an existing
    installation's Secret has none.
13. **The catalog shows the connection.** A tool of an `oauth_per_person`
    server is `connected` when the caller has a connection to its server,
    `missing` otherwise (ADR 0014 §5).

## Consequences

- People connect once per server; a vendor server registered from a
  template (FUN-86, FUN-87, FUN-108) needs no OAuth configuration when its
  authorization server offers Dynamic Client Registration.
- The gateway holds refresh tokens. They are encrypted with a key ring of
  the installation, bound to their row and person, and rotated keys are
  re-encrypted with `reEncryptSecret` (a maintenance task when a key is
  retired).
- `mcp_gateway.connection_created` names the person by pseudonym, so the
  connection events need the pseudonymizer of the audit (FUN-78).
- A server whose registering person leaves stops being checked with a
  token. Handing the discovery credential to another person is a follow-up
  (with FUN-89, which handles deleted users).
- "My connections" (list and revoke, FUN-109) reads and deletes
  `connections_connection`; revoking asks the target to revoke the grant
  (`revokeGrant`). See [ADR 0028](./0028-my-connections.md).
- Discovery reads the resource metadata at its well-known URL (RFC 9728);
  using the URL a server names in its `401` challenge is a follow-up.
- A tool list that repeats the credential it was sent (a configured one or
  a person's token) is not stored, in discoveries and definition checks.
- `@funduslabs/mcp-gateway-upstream/testing` gains a stub OAuth
  authorization server; the stub MCP server accepts the tokens it issues.

## Alternatives considered

- **`POST /v1/connections` returning a pending connection:** fewer
  resources, but "My connections" would list connections that never
  existed, and every reader would have to filter them out.
- **A separate `oauth` sub-resource of the server:** a second `ETag` and
  permission check for what is the same thing: how the target is reached.
- **A "broken" connection state:** shows the person what happened, but a
  connection that cannot be refreshed is useless; removing it with an event
  says the same and keeps one meaning for "connected".
- **URL-mode elicitation now:** nicer in clients that support it, but it
  needs sealed state and multi-round-trip requests, which are not built.
- **Binding the `state` to a cookie the gateway sets:** a real browser
  binding, but the platform proxy is the only party that sees the session,
  and a gateway cookie on the tenant origin is not part of the platform's
  contract.
