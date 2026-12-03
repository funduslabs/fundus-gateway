# 0010: Catalog templates

- Status: accepted
- Date: 2026-12-02
- Builds on: [ADR 0001](./0001-access-model-and-spicedb-schema.md) §2, §3,
  [ADR 0008](./0008-server-registration-and-tool-discovery.md)
- Amended by: [ADR 0014](./0014-catalog-api.md) §4 (`toolDescriptions`:
  the catalog descriptions of the server's tools in English and German);
  FUN-86 (2026-12-03, §2: a fixed issuer may have variables of its own,
  such as a directory's tenant ID)

## Context

Vendors run their own MCP servers. A catalog template lets the platform
team register one without researching it: the URL (often with a
tenant-specific host), the credential mode and OAuth setup, which tools
should be granted to whom, and descriptions in English and German
(FUN-85). Each vendor template is its own work (FUN-86, FUN-87, FUN-108);
this decision is the mechanism. The ticket left open where templates live,
how a registration refers to one, and how recommended permissions are
applied while the permissions API (FUN-71) is built in parallel.

## Decision

1. **Templates are versioned data of the service.** They live in the
   module `templates` of `service-mcp-gateway`
   (`src/modules/templates/data/`), one file per template, and ship with
   the image. They are no published contract: clients read them through
   the API, and only the service interprets them. The shipped catalog is
   empty until the vendor templates arrive.
2. **One schema validates every template**, at start: the service does
   not start with an invalid template or two with the same id. A template
   has a stable kebab-case `id`, an integer `version` raised with every
   change, `vendor`, `name`, `description` in `en` and `de`, `checkedAt`
   (the date the vendor data was last checked), `transport`
   (`streamable_http`, the only one the gateway speaks), `url`, the
   `credentialMode` of ADR 0008 with `oauth` setup, a `suggestedPrefix`
   and `recommendedPermissions`.
   - `url.pattern` is the MCP endpoint with `{name}` placeholders for
     tenant-specific parts (`https://{site}.example.com/mcp`); every
     placeholder is declared in `url.variables` with labels and a
     `pattern` its value must match. The scheme is literal and
     placeholders stand only in the host and port. Values may only hold
     letters, digits, `.` and `-` besides, and the filled URL must keep
     the template's path, so a value can never change the scheme, path,
     user info or query.
   - `oauth` is present exactly when the credential mode is
     `oauth_per_person`: where the authorization server is found
     (`protected_resource_metadata`, or a fixed `issuer`), how the client
     is registered (`dynamic`, `client_id_metadata_document`,
     `pre_registered`) and the scopes. It is information for the
     credentials work (FUN-82); this decision stores and shows it only. A
     registration takes the issuer and the scopes into the server's OAuth
     configuration ([ADR 0025](./0025-oauth-per-person-connections.md) §1).
   - A fixed `issuer` may hold placeholders of `url.variables`, also ones
     that stand nowhere else: a tenant-specific authority whose part is
     not in the server's URL, such as the tenant ID of Microsoft Entra ID
     (`https://login.microsoftonline.com/{tenantId}/v2.0`, FUN-86). Every
     variable must stand in `url.pattern` or the issuer, and one in the
     issuer's host must stand in the server's host too. The issuer starts
     with a literal `http://` or `https://` (the OAuth client calls `http`
     only on loopback for development, ADR 0025 §11); a variable that stands in it may not
     accept `.` or `..`; and filled, with the examples at start and with
     the given values at registration, it must be a URL the parser keeps
     as written: no user info, query, fragment, default port or dot
     segment. So a value can never move the issuer to another host or
     climb its path. The variables keep their name `url.variables`
     so the API and the console's registration form stay as they are.
   - A recommended permission names a group of the server's tools by
     their upstream names, the intended `audience` (`everyone` or
     `selected_teams`) and a description in both languages.
3. **Installations add their own templates as files.** The configuration
   `templates.files` lists JSON files with one template each, validated
   like the shipped ones; an id may not repeat a shipped one. This is how
   an organisation describes its internal MCP servers once, and how the
   features load a test template for the stub MCP server.
4. **Reading templates** (`GET /v1/templates`, `GET /v1/templates/{id}`,
   tag `templates`) needs `mcp_gateway.manage_servers` (docs/api.md rule
   4). Templates are the same for every tenant and hide nothing, so a
   caller without it gets `403`, not an empty list. The catalog is small
   and returned whole, ordered by vendor and name, without paging.
5. **Registering from a template** is `POST /v1/servers` with
   `template: { id, variables }` instead of `url` and `credentialMode`,
   which the template gives; `name`, `description` (English) and `prefix`
   default to the template's. Sending `url` or `credentialMode` with a
   template, a missing or invalid variable, or an unknown template is
   `400`. The registration then follows ADR 0008 unchanged: the same
   discovery, address checks, events and approval. The server stores the
   template's id and version (`template` in its attributes); a server
   registered without one has `template: null`.
6. **Recommended permissions are offered per server.**
   `GET /v1/servers/{id}/recommended-permissions` resolves the template's
   recommendations against the server's stored tools by upstream name,
   with the tools found and the names not (or no longer) listed by the
   server. A server without a template, or whose template is no longer
   shipped, has none. Each is the resource `<serverId>.<recommendation>`,
   so the same recommendation of two servers stays apart; its strong
   `ETag` covers the server's version and the recommendations as
   resolved, the tools included.
7. **Applying them is one confirmed action.**
   `POST /v1/servers/{id}/apply-recommended-permissions` with `If-Match`
   takes the recommendations the administrator accepts, each with the
   users and teams chosen for it, and grants `call` on each of the
   recommendation's tools to each of them, in one tenant transaction.
   `If-Match` must be the exact `ETag` of the recommendations (`*` is
   refused): a changed server, catalog or tool list is a `412`, so nothing
   is granted that the administrator did not see. Every grantee must be a
   user or team of the tenant, asked of the platform's authorisation API
   before anything is written (`422` `grantee_unknown`, the same for a
   missing and a foreign one). One application writes at most 500 grants,
   one atomic relationship write. `Idempotency-Key` makes a retry grant
   and emit its events once. SpiceDB has no tenant-wide grantee, so the `everyone`
   audience is a hint: the administrator picks the teams (an all-staff
   team, for instance). It needs `mcp_gateway/server#manage`, like every
   grant (docs/api.md, `permissions`), and answers `204`.
   - A server whose tools are not discovered yet is `409`
     `server_tools_not_discovered`; one without a template `409`
     `server_without_template`.
   - Grants may be applied before approval: `tool#call` includes
     `available`, so nothing is usable until the server and its tools are
     approved (FUN-69).
8. **The grant is a seam for the permissions API.** Until the module
   `permissions` of FUN-71 exists, `grantToolPermissions` of the module
   `servers` writes each grant the way FUN-71 will: the relationship
   `mcp_gateway/tool:<id>#grantee@user:<id>` (or `team:<id>#member`,
   `#all_members` with subteams) with `touch` through the outbox, applied
   right after the commit with its ZedToken stored with the server, and
   one `mcp_gateway.permission_granted` per grant with a fresh `pgr_` id.
   FUN-71 replaces that one function with its grant service, which also
   stores each grant as a `permissions` resource that can be listed and
   revoked. (Done with FUN-71: the route passes `recordToolGrants` of the
   module `permissions` to the service as `grantTools`, ADR 0011 §10; a
   grant that exists already is left as it is.)

## Consequences

- A vendor template is one data file plus its features; it needs no code.
- The console (FUN-93) can offer a template, ask for its variables in
  either language, and show and apply its recommendations.
- Grants applied from a template are `permissions` resources since
  FUN-71 (ADR 0011 §10): listed and revoked one by one like every grant.
- Decisions taken as the more restrictive option and open to revision:
  reading templates needs `manage_servers`; template variables are
  restricted to letters, digits, `.` and `-`; applying needs `If-Match`
  and a team or user per accepted recommendation, never a tenant-wide
  grant.

## Alternatives considered

- **Templates in `mcp-gateway-contracts`:** would let the console read
  them without a request, but every template change would be a package
  release, and the service must interpret them anyway.
- **Templates in the database, edited through the API:** gives
  installations their own templates without files, but makes shipped data
  tenant data that needs migrations on every vendor change. Files in the
  configuration cover the internal servers of a self-hosted installation.
- **A template as a JSON:API relationship of the server:** closer to the
  letter of JSON:API, but the variables belong with the reference, and a
  template is no tenant resource with its own lifecycle.
- **Applying recommendations automatically on approval:** saves one
  step, but grants would reach people nobody chose; the ticket asks for
  suggestions the administrator confirms.
- **Waiting for FUN-71 before applying anything:** keeps one way of
  granting, but leaves the mechanism without its main use; the seam keeps
  the write in one replaceable function.
