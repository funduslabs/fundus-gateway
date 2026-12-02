# 0012: Virtual servers

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §1, §3, §4,
  [ADR 0002](./0002-mcp-proxy-design.md) §3,
  [ADR 0008](./0008-server-registration-and-tool-discovery.md),
  [ADR 0009](./0009-server-approval-and-status.md),
  [G-0012](https://github.com/funduslabs/workspace/blob/main/docs/decisions/G-0012-platform-api-and-access-model.md) §7.2

## Context

MCP clients connect to a virtual server, not to an upstream server: one URL,
`https://<tenant-host>/api/mcp-gateway/mcp/{virtualServer}`, gives a team the
tools of several servers (FUN-70). The MCP endpoint (FUN-73), the console
(FUN-113) and the catalog (FUN-114) build on the resource. The ticket left
these questions open, or answered them differently from the accepted ADRs:

- whether a virtual server has SpiceDB relationships (the ticket asks for
  them "per ADR 0001"; ADR 0001 §4 says it is no SpiceDB object);
- how tools of different servers are kept from colliding, and what is
  stored for them;
- whether the URL-safe name can change;
- what happens to a selected tool whose server is blocked or removed.

## Decision

1. **A module `virtual_servers`** owns the tables `virtual_servers_server`
   and `virtual_servers_tool` and the operations `createVirtualServer`,
   `listVirtualServers`, `getVirtualServer`, `updateVirtualServer` and
   `deleteVirtualServer` (tag `virtual-servers`, type `virtual-servers`,
   `/v1/virtual-servers`). It reads tools and their server's status only
   through `findToolReferences` of the module `servers`.
2. **The slug is the path segment** of the MCP URL: a lowercase letter,
   then lowercase letters, digits and `-`, at most 63 characters, unique
   per tenant (`409` `virtual_server_slug_taken`, checked first and again
   by a unique index) and **immutable**. Clients and saved agent
   configurations refer to the URL; a renamed slug would also free the old
   URL for another bundle that existing clients would then reach without
   notice. The display `name` and the `description` can change.
3. **Only tools of approved servers are added.** A tool not selected yet
   must be a stored tool of the tenant whose server is `approved`;
   otherwise `422` `tool_not_selectable`, with the same answer for an
   unknown tool, one of another tenant and one of a server that is not
   approved, so nothing of another tenant is revealed. `tools` in an
   update replaces the selection.
4. **Selected tools stay; availability is computed.** Each selected tool
   is stored with its tool id, server id, upstream name and exposed name,
   without a foreign key to the tool. A tool whose server is blocked,
   rejected or removed, or that its server no longer lists, stays selected
   and is shown with `available: false`; the MCP endpoint neither lists
   nor forwards it (ADR 0001 §3 still decides for every available one). An
   update may keep such a tool, but not add it again once taken out.
   Availability is read when the resource is read, so the `ETag` of a
   virtual server changes when one of its servers is blocked or unblocked.
5. **Namespacing is the server's.** The exposed name is the one the
   servers module stored at discovery (`<prefix>__<name>`, ADR 0002 §3);
   it is unique per tenant among stored tools, so tools of different
   servers never collide. Within a virtual server it is unique too (unique
   index): a stored entry of a removed server can share its exposed name
   with a tool of a newly registered server with the same prefix, and
   adding that tool while the old entry stays is `409`
   `exposed_name_taken`. Renaming tools and overriding descriptions are
   out of scope for the first release.
6. **No SpiceDB relationships.** A virtual server is no access boundary and
   has no definition in the fragment (ADR 0001 §4), so nothing is written
   to the outbox but its events. The ticket's "SpiceDB relationships for
   the virtual server" is superseded by ADR 0001; access to each tool
   stays decided by `tool#admit` and the grants of FUN-71.
7. **Access.** Every operation needs `mcp_gateway.manage_servers`, read
   included (docs/api.md rule 4): creating answers `403` without it (the
   operation hides nothing); reading, changing and deleting answer `404`,
   and the list is empty. The ticket's `server_manage` is this permission.
8. **Events.** `mcp_gateway.virtual_server_created`, `…_updated` (with
   `changedFields` among `name`, `description`, `tools`; none when nothing
   changed) and `…_deleted`, in the transaction of the change. Changes use
   `If-Match` and the creation `Idempotency-Key`, like servers.

## Consequences

- FUN-73 resolves `/mcp/{slug}` through this table and serves only the
  available tools; FUN-113 shows `available` and the exposed names; FUN-114
  filters the selected tools per caller.
- Stale entries of removed servers stay until an administrator takes them
  out; the console should point them out.
- Prompts and resources join the selection when the gateway stores them
  (ADR 0001 §3).
- Decisions taken as the more restrictive option and open to revision: an
  immutable slug, reads only with `manage_servers`, no re-adding of a tool
  whose server is not approved.

## Alternatives considered

- **A SpiceDB object per virtual server:** a second place to grant access
  that has to agree with the tool grants (ADR 0001, Alternatives).
- **A foreign key to the tool with `on delete cascade`:** simpler, but a
  removed server's tools would silently leave every virtual server, and
  the ticket wants them kept and shown as unavailable.
- **A mutable slug:** convenient for typos, but existing client
  configurations would break or reach another bundle.
