# 0008: Server registration and the first tool discovery

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §2, §4, §8,
  [ADR 0002](./0002-mcp-proxy-design.md) §3, §4, §6,
  [ADR 0005](./0005-upstream-client-package-and-address-guard.md),
  [ADR 0006](./0006-data-layer-and-outbox.md) §7, §8

## Context

Registering a remote MCP server is the first domain feature (FUN-68) and
the pattern later modules follow. The ticket and the earlier ADRs left
these questions open:

- what a registration does when the server cannot be discovered, and when
  it wants a credential the gateway cannot have yet (credentials come with
  FUN-77 and FUN-82, approval with FUN-69);
- whether registering provisions the tenant's gateway implicitly
  (ADR 0006, Consequences);
- what a changed URL does to the stored tools, before pinning by hash
  (FUN-72) exists;
- how much of the owner is checked;
- how a removal clears SpiceDB.

## Decision

1. **A module `servers`** owns the tables `servers_server` and
   `servers_tool` and the operations `registerServer`, `listServers`,
   `getServer`, `updateServer`, `removeServer` (tag `servers`) and
   `listServerTools` (tag `tools`), as [docs/api.md](../api.md) plans them.
2. **Discovery before anything is written.** Registering runs a tool
   discovery through the upstream client (`listTools`, every page, over a
   connection of the tenant), outside any transaction, and only then
   writes the server, its tools, `mcp_gateway.server_registered` and the
   creation of their SpiceDB objects in one tenant transaction. The
   discovery is sent without a credential, since none can be configured
   yet:
   - tools listed: the server is `pending_approval`, with a snapshot of
     every definition as listed;
   - `401` and a `credentialMode` other than `none`: the server is
     `discovery_pending`, and `discoveryNextStep` says what lets the
     discovery run (`connect_account` for `oauth_per_person`,
     `configure_credentials` for `secret_reference` and `dynamic_secret`);
     the credentials work runs the discovery once the credential exists;
   - a URL the gateway may not call (scheme, user info, a forbidden
     address, ADR 0002 §6.4): `422` `server_url_refused`;
   - anything else, also a `401` with `credentialMode` `none`: `422`
     `discovery_failed`, and nothing is stored. The error names the upstream
     client's code, never what the server sent (ADR 0005 §8).

   The same check covers ADR 0002 §6.1: a server that does not speak MCP
   2026-07-28 does not list its tools and is refused. A server that lists
   its tools without a credential is discovered even with
   `oauth_per_person`; approval still decides about it.

   The whole discovery has one deadline, `upstream.discoveryTimeout`
   (25 s), below the platform proxy's timeout, so the caller gets the
   gateway's answer. A definition PostgreSQL cannot store as listed (an
   upstream name above 512 bytes, a NUL character or an unpaired surrogate) fails the discovery
   before the transaction, and a failed query leaves the transaction
   without its bound parameters, so upstream content never reaches a log.
   The URL has no user info, query or fragment: it is shown to every
   console reader, and credentials are configured separately.

3. **The gateway must be provisioned first.** Registering checks the
   tenant's gateway through `requireProvisionedGateway` of the module
   `gateway` and answers `409` `gateway_not_provisioned` without it,
   before the upstream server is called. The gateway object is the parent
   every server needs (ADR 0001 §2); provisioning stays one explicit state
   change with its own event.
4. **Names.** The prefix is unique per tenant (`409`
   `server_prefix_taken`, checked before the discovery and again by a
   unique index) and immutable: `updateServer` does not accept it. Every
   tool's exposed name is derived once at discovery (ADR 0002 §3.3) and
   stored; it is never derived again. Plain names (`<prefix>__<name>`) are
   given first and derived ones after, in the order of the upstream names,
   so the mapping does not depend on the order of the list.
5. **SpiceDB.** The server's `tenant` and `gateway` links and each tool's
   `tenant` and `server` links are written with `create` through the
   outbox, in batches of at most 500 updates whose ZedToken is stored with
   the server. Nothing is `approved` on registration.
6. **A new URL is a new definition** (ADR 0001 §4). `updateServer` with a
   new URL discovers the tools again at it first (`422` as above, nothing
   changed), sets the server back to `pending_approval` (or
   `discovery_pending`), queues the deletion of `server#approved`, and
   lets the stored tools follow the new list by upstream name: a tool
   listed again keeps its id and exposed name and takes the new
   definition, a new one is added, one no longer listed is removed with
   its relationships. The update emits one `mcp_gateway.server_updated`
   with the changed attribute names. Per-tool events with definition
   hashes (`mcp_gateway.tool_definition_changed`) come with pinning
   (FUN-72), which will reuse this snapshot update.
7. **Removal clears SpiceDB by filter.** `removeServer` deletes the rows
   and queues, per tool and then for the server, the deletion of every
   relationship of the object, so grants, kill switches and states added
   by later features go too. Their ZedToken is stored with the tenant's
   gateway, since the objects are gone.
8. **Changes are decided on the locked row.** The permission is checked
   again after a discovery, and `updateServer` takes its changes again
   from the row it locks; a URL changed meanwhile answers `412`, so a
   discovery never applies to another URL than the one it asked.
9. **ZedTokens.** A server's writes and its withdrawn approval store their
   ZedToken with the server and with the tenant's gateway, the tenant's
   latest gateway write (ADR 0001 §8); tools have no token of their own,
   the server's covers them.
10. **The owner is a reference.** `owner` is a user (`usr_…`) or team
    (`tea_…`) of the platform, checked for its form only. It grants
    nothing; the platform's directory stays the authority for names and
    membership.
11. **Access.** Registering needs `mcp_gateway.manage_servers` (`403`
    without it: the operation hides nothing). Changing and removing check
    `mcp_gateway/server#manage` on the server; reads need any console
    permission (docs/api.md rule 4). A server that is missing, of another
    tenant or not permitted is `404`; without a console permission the
    list is empty.

## Consequences

- FUN-69 (approval) adds `approved` and `rejected` to the status and
  writes `server#approved`; FUN-72 (pinning) adds definition hashes to
  the stored snapshot and emits per-tool events; FUN-77 and FUN-82 run
  the pending discovery once a credential or connection exists.
- A registration takes as long as the upstream server's `tools/list`,
  within the upstream timeout of the configuration.
- Decisions taken as the more restrictive option and open to revision:
  a server that cannot be discovered is not registered; a changed URL
  withdraws the approval and replaces the snapshot; the gateway must be
  provisioned explicitly; owners are not looked up at the platform.

## Alternatives considered

- **Registering first, discovering in the background:** a registration
  would never wait for the upstream server, but an unreachable or wrong
  URL would leave a server that can never be approved, and the response
  could not say whether discovery worked.
- **Storing a failed discovery as `discovery_failed`:** keeps the input
  of a typo, but a server the gateway may not or cannot call is no
  catalog entry; the client sees the reason and sends a corrected request.
- **Provisioning the gateway implicitly with the first server:** one call
  less, but two state changes and two events in one operation, and the
  gateway's lifecycle spread over modules (ADR 0006).
- **Replacing all tools on a new URL:** simpler, but every tool would get
  a new id and exposed name, breaking grants and saved client
  configurations once they exist.
- **Deleting known relationships on removal:** a single write, but it
  misses relationships later features add, which would then point to an
  object that no longer exists.
