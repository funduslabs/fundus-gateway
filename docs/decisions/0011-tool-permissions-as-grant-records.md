# 0011: Tool permissions as grant records

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §2, §4, §5, §8,
  [ADR 0006](./0006-data-layer-and-outbox.md) §7,
  [ADR 0008](./0008-server-registration-and-tool-discovery.md) §7, §9,
  [docs/api.md](../api.md) rules 4 and 7

## Context

ADR 0001 decides what a grant is in SpiceDB: `grantee` on a tool, or
`tool_grantee`, `prompt_grantee`, `resource_grantee` and `sampling_grantee`
on a server, to a user, a service account or a team with or without its
subteams. docs/api.md rule 7 shows grants as resources: creating one
grants, deleting one revokes, and both answer only once SpiceDB applied the
change. FUN-71 builds the API. These questions were open:

- whether a grant is only a relationship, or also a record of the gateway;
- what a grant may be on before prompts are stored (they come with FUN-72);
- how a subject outside the organization is handled, since the platform
  refuses a relationship to it;
- who may ask whether someone else may call a tool, and with which
  credential, since the platform's authorisation API needs
  `platform.view_access` to answer about another subject on the caller's
  token;
- what happens to grants when their server or tool goes;
- what the API answers when SpiceDB cannot apply the change right away.

## Decision

1. **A module `permissions`** owns the table `permissions_grant` and the
   operations `grantPermission`, `listPermissions`, `getPermission`,
   `revokePermission` and `checkToolPermission` (tag `permissions`). A row
   is the record of exactly one relationship; SpiceDB decides access, the
   row is what the API lists, shows and revokes. A grant is never changed
   (there is no `PATCH`); its `status` is `active`, or `revoking` from its
   revocation until SpiceDB confirmed the deletion (item 6).
2. **Granularity.** A grant is on a server (`access` `tools`, `prompts`,
   `resources` or `sampling`) or on one tool (`tools` only). Grants on a
   single prompt come with stored prompts (FUN-72); a server grant on
   `prompts` already covers them. The same relationship is granted once
   (`409` `permission_exists`, a unique key over the grant's parts).
3. **Subjects.** A user, a service account or a team; a team grant has
   `includeSubteams` (`team#all_members`, otherwise `team#member`). Before
   anything is written, the gateway asks SpiceDB with its own credential
   whether the subject belongs to the tenant (`<type>:<id>#tenant`); one
   that does not is `422` `subject_not_found`. Names are not looked up: the
   platform's directory stays the authority.
4. **Who grants.** Granting and revoking check `mcp_gateway/server#manage`
   on the server of the object (today `mcp_gateway.manage_servers`); a
   server or tool that is missing, of another tenant or not manageable is
   `404`. Reads and the check need `mcp_gateway.manage_servers`
   (docs/api.md rule 4). The API writes only the grant relations of the
   fragment on objects the caller manages; it never gives a tenant-wide or
   console permission, so it allows no escalation beyond what ADR 0001
   already accepts (a manager can grant themselves a tool).
5. **One transaction.** The row, `mcp_gateway.permission_granted` or
   `…_revoked` (with the grant's data from the event catalogue) and the
   relationship change are written in one tenant transaction (G-0011
   §7.4.10). A grant is a `touch`, idempotent when the outbox retries it,
   queued with the server, so its ZedToken is stored with the server and
   the tenant's gateway (ADR 0001 §8, ADR 0008 §9). A revocation is a
   delete by the exact filter (resource, relation, subject with `member` or
   `all_members`): the platform applies it also when the subject has left
   the tenant, where an exact `delete` update would be refused and hold up
   the tenant's later changes. It is queued with the grant record
   (`permissions/grant:<id>`), whose ZedToken store deletes the revoked
   row and stores the token with the server and the gateway.
6. **The answer comes once it is in effect.** The request applies its
   change right away and stores its ZedToken. When SpiceDB has not applied
   it, the change stays in the outbox, which keeps applying it, and the
   answer is `503` `relationships_not_applied`: a grant is listed although
   it may not hold yet; a revoked grant stays `revoking` until the outbox
   applied the deletion, whoever applies it, so a revocation is never
   lost. Revoking a `revoking` grant again queues the deletion again (no
   second event), which also recovers one the outbox gave up on (`dead`);
   while it is `revoking`, the same grant cannot be made again (`409`), so
   an old deletion never removes a newer grant. A revocation takes away
   that one relationship: access through another grant, or observe mode,
   stays. The gateway asks the outbox up to three times, since a
   message another replica's dispatcher processes at the same moment can
   read as not applied once (a follow-up in `@funduslabs/events-server`).
7. **Grants go with their object.** `permissions_grant` references the
   server and the tool with cascading foreign keys; the module `servers`
   exports its tables for this, and nothing else of them is used. Removing
   a server, or a tool its server no longer lists, removes its grant rows
   in the same transaction, while the removal deletes the relationships by
   filter (ADR 0008 §7). Those removals emit `server_removed` or
   `server_updated`, not one `permission_revoked` per grant.
8. **The effective check.** `GET /v1/tools/{id}/permission-check` asks, for
   a user or service account, in one fully consistent evaluation:
   `gateway#admitted`, `tool#available`, the grant on the tool and on its
   server, `tool#call` and `tool#admit`. It answers `allowed` (`admit`, what
   a `tools/call` enforces), `call`, `granted`, `available` and `admitted`,
   which explains a refusal. The gateway asks with its own credential: the
   console's administrators need not hold `platform.view_access`, and the
   gateway has decided that the caller may ask. Until the platform applies
   consistency for its own membership writes, checks are fully consistent
   (ADR 0001 §8); a revoked relationship therefore no longer counts on the
   next check, while another grant or observe mode may still allow the call.
9. **`If-Match` on revocation**, like every `DELETE` of configuration.
   Only the status of a grant changes, so its `ETag` changes when it
   becomes `revoking`: a repeated revocation sends the current one.

10. **Grants made by another module** go through the same records. The
    recommended permissions of a template (ADR 0010 §8) are granted with
    `recordToolGrants` of this module, which the route passes to the
    module `servers` as a callback, so neither module imports the other
    both ways: in the caller's transaction, each new grant is stored with
    its event and one relationship write is queued; a grant that exists
    already (also one being revoked) is left as it is.

## Consequences

- A grant has an id, a creation time, an actor in its event and a tenant
  filter in PostgreSQL; lists page and filter in SQL (by server with its
  tools, tool, subject, access).
- A subject removed from the organization after a grant keeps its row
  until FUN-89 handles `user.deleted`; its relationship no longer holds,
  since every permission needs `& tenant->member`, and it can be revoked.
- After a `503` the shared idempotency middleware has released the
  `Idempotency-Key`: a retried grant answers `409` `permission_exists`
  instead of the first answer. Keeping the key with the mutation is a
  follow-up for `@funduslabs/server`.
- Two properties of the outbox of `@funduslabs/events-server` affect
  grants as every relationship write of the gateway, and are follow-ups
  there: a change the platform refuses for good (a subject that left the
  tenant between the check and the write) is retried with backoff until it
  is `dead` and holds up the tenant's later changes meanwhile, since 4xx
  answers are not told apart from transient failures; and a worker whose
  lease expired is not fenced, so a late delete may still reach the
  platform after another worker completed it and the grant was made again.
- The module `permissions` depends on the module `servers` (tables for the
  foreign keys, `findTool`); `servers` does not depend on it.
- Decisions taken as the more restrictive option and open to revision:
  reads and checks need `manage_servers`; a subject must belong to the
  tenant; the answer waits until SpiceDB applied the change.

## Alternatives considered

- **Relationships only, listed from SpiceDB:** no second copy, but no ids
  for events and revocation, no paging or filters in SQL, and no tenant
  filter of the gateway's own on what is listed.
- **The caller's token for the check:** the platform would refuse it
  without `platform.view_access`, a platform permission a gateway
  administrator does not need otherwise.
- **`201` before SpiceDB applied the grant:** faster, but the console
  would show access that does not hold yet, and a revocation that still
  lets calls through (docs/api.md rule 7).
- **`create` instead of `touch`:** it would fail a retried write that
  SpiceDB applied before the answer was lost, leaving the message `dead`.
- **Revoking grants with `permission_revoked` events when their server or
  tool goes:** one event per grant for a single removal, and a second
  write path for relationships the removal deletes by filter anyway.
