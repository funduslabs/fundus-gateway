# 0028: "My connections": list and revoke a person's connections

- Status: accepted
- Date: 2026-12-03
- Builds on: [ADR 0025](./0025-oauth-per-person-connections.md) §5, §10,
  [ADR 0003](./0003-audit-record-pseudonymisation-and-reidentification.md) §2.4,
  `@funduslabs/secrets` (`revokeGrant`, RFC 7009)
- Amends: [ADR 0025](./0025-oauth-per-person-connections.md) §10 (a person
  revokes their connection, not only the gateway)

## Context

The gateway holds people's tokens for target systems (ADR 0025). People
must see which accounts it holds for them and revoke them at any time
(FUN-109). The ticket asks for the status values `active`, `broken` and
`revoked`, a "last used" time, revocation at the target where it is
supported, and that a person sees only their own connections. An admin
view of all connections of a server is not in the decided scope.

## Decision

1. **`GET /v1/connections` lists the caller's own connections**
   (`listConnections`): one `connections` resource per row of
   `connections_connection` of the caller, with the server as a
   relationship and its name as `serverName`, `status`, `connectedAt`,
   `lastUsedAt` and the granted `scopes`. Never a token. Newest first,
   cursor paging, `filter[server]`. There is no read of another person's
   connections, and no single-resource `GET`: the list says everything a
   person needs. A service account has no connections.
2. **Two statuses.** `active`: a call would use the connection. `broken`:
   it was made for another URL or another target (issuer, client) than the
   server's now, or its access token expired and the target issued no
   refresh token (an access token that expires within 30 seconds counts
   as expired, as in the call path); the person has to connect again. This
   is the check of the call path (ADR 0025 §5, §6), done in SQL. There
   is no `revoked` status: a revoked connection is deleted (ADR 0025 §5
   chose removal over a stored "broken" state for refused renewals), so it
   is never listed; the event records it.
3. **`lastUsedAt`** is when the gateway last sent the connection's access
   token to the target, for a person's call or a definition check (ADR
   0025 §9), stored in `connections_connection.last_used_at` to the minute:
   a call writes it only when it is older than a minute, so the call path
   rarely writes. Connecting again resets it and `connectedAt`.
4. **`DELETE /v1/connections/{id}` revokes** (`revokeConnection`): in one
   transaction, under the connection's row lock (a renewal running now
   finishes first, so the newest grant is the one revoked), the gateway
   asks the target to revoke the grant (`revokeGrant`, RFC 7009, the
   refresh token when there is one) when the grant was issued by the
   server's current target to the gateway's client there and the target
   offers a revocation endpoint; then it deletes the row with the encrypted
   tokens and emits `mcp_gateway.connection_revoked` naming the person by
   pseudonym (ADR 0003 §2.4), `data` the server only. `204`. The person's
   next call is refused with `-31004` and the link to connect again (ADR
   0025 §7).
5. **The tokens are deleted even when the target refuses or does not
   answer.** A person who revokes wants the gateway to stop holding their
   account; only the gateway held these tokens, so after the deletion
   nobody can use them, whatever the target did. The target's answer is
   logged (by code), not returned. Waiting for the target, or failing the
   revocation, would leave the tokens with the gateway. A target that does
   not answer within 15 seconds counts as refusing. This is the more
   restrictive choice and can be revisited.
6. **No `If-Match`.** A connection is the person's grant, not
   configuration (docs/api.md: `If-Match` on configuration); revoking
   always revokes the current one.
7. **Access.** `mcp_gateway.use` (checked by the platform proxy) and the
   connection's person: a connection that is missing, of another person or
   of another tenant is `404`, as every hidden resource is.
8. **No admin view.** Listing all connections of a server, even with
   pseudonymised persons, is not built: it is outside the decided scope
   and needs a product decision first. Administrators see connections in
   the audit (`connection_created`, `connection_revoked`). Removing a
   server removes its connections (ADR 0025).

## Consequences

- The call path writes `last_used_at` at most once a minute per
  connection, in its own short transaction.
- The stub OAuth authorization server of
  `@funduslabs/mcp-gateway-upstream/testing` records revocations and ends
  a revoked refresh token's access tokens (RFC 7009 §2.1).
- A grant is revoked at the target only while the server's current target
  (found for its URL and OAuth configuration now) has the grant's issuer
  and client. A grant made for another URL, issuer or client, or before a
  changed configuration whose target has not been found again, is deleted
  without asking the target: the client it was issued to may no longer be
  known. As in ADR 0025 §5, a grant stays usable when a changed
  configuration leads to the same issuer and client.
- A call that read the access token before the revocation committed may
  still send it once; the revocation does not wait for calls in flight.
  Where the target offers revocation, that token no longer works.
- The console's "My connections" lists the connections, revokes one after
  a confirmation and connects a broken one again.

## Alternatives considered

- **A `revoked` status kept as a tombstone:** shows the person their past
  revocations, but keeps rows (and a pseudonymous history) the audit
  already holds, and every reader would have to filter them out.
- **Failing the revocation when the target refuses:** the person's account
  stays reachable through the gateway until the target recovers.
- **Recording every use:** exact, but a write on every call.
