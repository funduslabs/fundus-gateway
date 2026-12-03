# 0014: Catalog API for business users

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §3,
  [ADR 0002](./0002-mcp-proxy-design.md) §9,
  [ADR 0010](./0010-catalog-templates.md),
  [ADR 0011](./0011-tool-permissions-as-grant-records.md),
  [ADR 0012](./0012-virtual-servers.md),
  [ADR 0013](./0013-tool-definition-pinning.md),
  [docs/api.md](../api.md) rule 6
- Amends: [ADR 0010](./0010-catalog-templates.md) §2 (a template may
  describe the server's tools in both languages)
- Amended by: [ADR 0023](./0023-kill-switch.md) §10 (a stopped tool is left out)

## Context

Business users find a tool in the catalog and connect their client in one
click (README, "Who uses it"). FUN-114 asks for the API behind it: the
virtual servers and tools a person may use, with catalog descriptions in
English and German, whether a tool needs a personal connection and whether
the caller has one, and a search. The ticket predates two decisions that
change it:

- docs/api.md rule 6 (from ADR 0002 §9, "no dead ends"): a refused MCP
  call links to the catalog, so the catalog shows the approved, not
  stopped tools of the tenant's virtual servers to every holder of
  `mcp_gateway.use`, and per item whether the caller can use it now and,
  if not, why. It replaces the ticket's "only the tools the caller may
  call".
- ADR G-0013: code first, so the ticket's `openapi/v1.yaml` is the route
  metadata and the generated snapshot.

Open were: the shape and path of the operations, which tools count as in
the catalog after ADR 0013 (tools awaiting re-approval), how access is
asked without a cache, where the German descriptions come from (templates
had no per-tool texts), and what "has a connection" means before personal
connections are stored (FUN-82).

## Decision

1. **A module `catalog`** with two read-only operations, tag `catalog`,
   separate from the administrative resources:
   `GET /v1/catalog/virtual-servers` (`listCatalogVirtualServers`) and
   `GET /v1/catalog/virtual-servers/{id}` (`getCatalogVirtualServer`). The
   resource type is `catalog-virtual-servers`; its id is the virtual
   server's `vsr_` id, like every resource path (the slug is an attribute,
   with `mcpPath`, `/api/mcp-gateway/mcp/{slug}`). The path is relative:
   the request reaches the service at its internal address through the
   platform proxy, and the product JWT does not name the tenant host, so
   the client resolves it against the tenant URL it called; the SDK
   returns it as `mcpUrl`. The module reads the tables
   of `virtual_servers` and `servers` through their public exports and
   owns no table; it emits no events, since it changes nothing.
2. **What the catalog shows.** A virtual server is listed while it offers
   at least one catalog tool. A catalog tool is a selected tool still
   stored with the server it was selected from, whose server is
   `approved`, and whose own status (ADR 0013) is `approved` or `changed`.
   Tools of blocked, rejected or removed servers, tools never approved
   (`pending_approval`) and rejected tools are not shown. A `changed` tool
   is shown with its approved definition (title, description), never the
   changed one, which nobody has approved; it is not usable.
3. **Usable, and why not.** Per tool the catalog answers `usable` and a
   `reason`, with the checks of a `tools/call` (ADR 0001 §3) and the
   precedence of ADR 0002 §9: `stopped` (the caller is stopped:
   `gateway#admitted` fails), `awaiting_approval` (PostgreSQL first: the
   tool is `changed`), `server_unavailable` (the server's last successful
   definition check is older than two check intervals, so the proxy does
   not serve its tools, ADR 0002 §4.4), `unavailable` (`tool#available` fails: the tool is
   stopped), `permission_missing` (`tool#admit` fails: no grant to the
   caller or their teams). Observe mode counts as usable, like on the call
   path. The checks run through the platform's authorisation API with the
   caller's own token (they ask about the caller, so no
   `platform.view_access` is needed), one bulk evaluation of at most 500
   checks per 249 tools, at most four at a time; the query reads only the
   title and description of each definition, not its schemas, fully consistent and
   never cached (G-0011 §7.4.8). The evaluation runs after the tenant transaction, so no
   database connection waits on the platform. Responses are
   `Cache-Control: no-store`.
4. **Descriptions in English and German.** A template may now carry
   `toolDescriptions`, a text in both languages per upstream tool name
   (at most 500; none when left out). A tool's catalog description is,
   in this order: its template's text for it; the description of its
   approved definition; its template's description of the server; the
   server's description. A text of the server has one language and stands
   for both; `descriptionSource` (`template` or `server`) says which one
   it is, so the console can mark untranslated texts.
5. **Personal connections.** `connection` is `not_required` unless the
   tool's server uses `oauth_per_person`; then it is `connected` or
   `missing`. Personal connections are stored by FUN-82; until then nobody
   has one, so such a tool always answers `missing`. That is true today
   and needs no change of the API when connections arrive. Each tool
   also names its server by `serverId` (added with FUN-95), the server a
   personal connection is started for (`POST /v1/connection-authorizations`,
   ADR 0025), so the catalog can offer "Connect your account".
6. **Search and filters.** `filter[search]` matches, ignoring case, a
   virtual server's name, slug or description, or a catalog tool's exposed
   name, upstream name, approved title (its own or that of its
   annotations) or description, or its template
   description in either language (templates are service data, so those
   are searched in memory first and passed to the query). A virtual server
   matched by its own fields shows all its tools; one matched only through
   tools shows those tools. `filter[usable]=true` keeps only the tools the
   caller can use now (and only virtual servers with one): exactly the
   tools granted to the caller or their teams, the ticket's view;
   `false` keeps the others. Order by `name` (default) or `slug`; pages of
   at most 50 virtual servers, since each page is one evaluation per 249
   tools. A page filtered by `usable` can hold fewer virtual servers than
   its size, with the cursor still pointing past the rows read.
7. **Access.** Every holder of `mcp_gateway.use`, which the platform proxy
   checks; the operations need no console permission (docs/api.md rule 6).
   They never show grants of other people, credential configuration,
   server URLs or the audit. Every read is scoped by the tenant of the
   product JWT; a virtual server of another tenant, an unknown one and one
   without catalog tools are the same `404`.

## Consequences

- FUN-95 builds the self-service catalog on `client.catalog` and the
  hooks `useCatalogVirtualServers` and `useCatalogVirtualServer` of the
  SDK; the "connect" step uses the SDK's `mcpUrl`.
- FUN-73 can link a refused call to
  `/v1/catalog/virtual-servers/{id}`, which shows the tool and why it is
  refused.
- FUN-82 replaces the fixed `missing` with a lookup of the caller's
  connection. A tool stopped by a kill switch, on its own or with its
  server, is left out of the catalog since FUN-80 stores kill switches
  ([ADR 0023](./0023-kill-switch.md) §10), as docs/api.md rule 6 asks.
- The caller's platform client calls the configured platform URL, like
  every caller-scoped check of the gateway; how that reaches a tenant host
  in a multi-tenant installation is the shared client's concern, not the
  catalog's.
- Prompts and resources join the catalog when virtual servers select them
  (ADR 0012, Consequences).
- Decisions taken as the more restrictive option and open to revision:
  tools awaiting re-approval show their approved definition only; pages of
  at most 50; the person's own stop is shown as `stopped` without scope.

## Alternatives considered

- **Only the tools the caller may call (the ticket's text):** superseded
  by docs/api.md rule 6; it is still available as `filter[usable]=true`.
- **`GET /authz/resources` for the caller's callable tools:** one call,
  but it pages through every tool the caller holds in the tenant instead
  of the tools on the page, and it cannot say why a tool is refused.
- **Path by slug (`/v1/catalog/virtual-servers/{slug}`, the ticket's
  `{name}`):** readable, but every other path names a resource by id, and
  the slug stays in the attributes.
- **German descriptions in a separate translation file:** a second place
  per vendor server; the template already holds the server's texts in both
  languages and is the one file a vendor template is.
