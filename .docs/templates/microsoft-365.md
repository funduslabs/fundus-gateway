# Catalog template: Microsoft 365 (Work IQ)

- Template: `microsoft-365`, version 1, opt-in:
  [`microsoft-365.json`](./microsoft-365.json), which an installation lists
  in `templates.files`; not shipped until the check below succeeds
- Checked: 2026-12-02, the OAuth setup against the gateway's OAuth client on 2026-12-03 (FUN-86)

## Which server

Microsoft maintains a remote MCP server for Microsoft 365 data: **Work IQ
MCP** at `https://workiq.svc.cloud.microsoft/mcp`, one endpoint for mail,
calendar, Teams, OneDrive and SharePoint with generic tools over Microsoft
Graph and Microsoft 365 Copilot. The template uses it.

Not used:

- **The per-app Agent 365 servers** (Mail, Calendar, Teams, SharePoint,
  OneDrive, Word, User, Copilot): Microsoft calls them a legacy experience,
  "Don't use in production environments or new projects", and points to
  Work IQ MCP instead.
- **Microsoft MCP Server for IT Admins** (`https://mcp.svc.cloud.microsoft/admin`,
  formerly `/enterprise`): Entra and Intune administration, not Microsoft 365
  data. A candidate for its own template.
- Community servers (for example Softeria's `ms-365-mcp-server`): not
  vendor-maintained; own or third-party servers are out of scope.

## What the template says, and where it comes from

| Template field                  | Value                                                                                                                | Source        |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------- |
| `url.pattern`                   | `https://workiq.svc.cloud.microsoft/mcp`, the same for every tenant                                                  | [1], probe    |
| `url.variables`                 | `tenantId`: the Entra directory (tenant) ID as a lowercase GUID, used only in the issuer                             | [1], probe    |
| `transport`                     | `streamable_http`: the endpoint answers a JSON-RPC `POST`                                                            | probe         |
| `credentialMode`                | `oauth_per_person`: delegated access only, no application-only access                                                | [1], [2]      |
| `oauth.authorizationServer`     | `issuer` `https://login.microsoftonline.com/{tenantId}/v2.0`, the tenant's authority                                 | [1], probe    |
| `oauth.clientRegistration`      | `pre_registered`: Entra has no dynamic client registration; Work IQ does not accept client ID metadata documents yet | [1], [5]      |
| `oauth.scopes`                  | `api://workiq.svc.cloud.microsoft/WorkIQAgent.Ask`, `api://workiq.svc.cloud.microsoft/WorkIQ.Read`, `offline_access` | [1], [6], [7] |
| `recommendedPermissions.read`   | `fetch`, `fetch_blob`, `call_function`, `ask`, `retrieve`, `list_agents`, `get_schema`, `search_paths`; everyone     | [2]           |
| `recommendedPermissions.write`  | `create_entity`, `update_entity`; selected teams                                                                     | [2]           |
| `recommendedPermissions.delete` | `delete_entity`; selected teams                                                                                      | [2]           |
| `recommendedPermissions.act`    | `do_action` (send, reply, forward, copy, move); selected teams                                                       | [2]           |

Microsoft's tool reference lists twelve tools [2]; the Agent 365 overview
speaks of ten [3]. A recommendation names all twelve: the console shows a
tool the server does not list as missing. `retrieve` is in
preview. Writes are blocked by Work IQ's own tenant policy until a
Microsoft 365 administrator enables them [2]; the gateway's grants come on
top of that, they do not replace it. Creating and changing, deleting, and
actions that reach other people (sending mail) are separate
recommendations, so a team can get one without the others.

Scopes: `WorkIQAgent.Ask` is the scope Microsoft's client guide names [1].
An Ask-only token hides the `/sharepoint` paths; reading them needs
`WorkIQ.Read` or `WorkIQ.Act`, and only `WorkIQ.Act` shows the SharePoint
paths that change data [7]. The template asks for `WorkIQ.Read` and leaves
out `WorkIQ.Act`: SharePoint stays read-only. The full scope strings follow
Microsoft's rule that `api://workiq.svc.cloud.microsoft` prefixes every
Work IQ scope [6]. An installation that wants SharePoint writes adds
`WorkIQ.Act` in its own template file.

## Entra app registration

What an installation sets up in its own Microsoft Entra tenant [1]:

1. Work IQ is enabled for the tenant: its service principal (app ID
   `fdcc1f02-fc51-4226-8753-f668596af7f7`) is provisioned; usage-based
   billing in Copilot Credits is activated, and an identity-based spending
   policy covers the approved users and the service "Work IQ API for
   custom apps and agents" (a Global or Billing Administrator does this).
   Consent alone does not enable billing [1].
2. An app registration, single tenant ("Accounts in this organizational
   directory only"), platform **Web** with the gateway's OAuth callback as
   redirect URI, and a client secret. Microsoft's guide names a Web client
   with a secret; a public client is not described for Work IQ.
3. The delegated permissions `WorkIQAgent.Ask` and `WorkIQ.Read` of Work
   IQ, with admin consent (for example by a Cloud Application
   Administrator).
4. Sign-in at the **tenant-specific authority**
   `https://login.microsoftonline.com/<tenant ID>/v2.0`. Microsoft's guide
   says to stop if discovery picks `/organizations` or `/common` [1].

`WorkIQAgent.Ask` is not a read-only permission [6]: what a person can do is
limited by their own Microsoft 365 permissions, Work IQ's tenant policy and
the gateway's tool grants.

## How the gateway connects

The server's protected resource metadata names
`https://login.microsoftonline.com/organizations/v2.0`, but a single-tenant
registration must sign in at its tenant's own authority [1]. The tenant ID
is not part of the server's URL, so the template has a variable of its own
for it, used only in the issuer (amended by FUN-86):

1. Registering from the template asks for `tenantId` and stores
   `https://login.microsoftonline.com/<tenant ID>/v2.0` and the template's
   scopes as the server's OAuth configuration. It must be the
   GUID, lowercase: Entra's metadata names the issuer with it, and the
   gateway accepts only metadata that names exactly the configured issuer.
   A domain name, `common` or `organizations` is refused.
2. The server's page shows the **Redirect URI** (**Credentials → OAuth
   client**; `redirectUri` of `GET /v1/servers/{id}/credentials`) to enter
   as the app registration's **Web** redirect URI.
3. The administrator enters the client in the same place: the app's client
   ID, the issuer the template filled in, its secret as a secret of the
   platform, and `client_secret_post` or `client_secret_basic` (both offered
   by Entra). The template's scopes stay. Through the API, a `PATCH
   /v1/servers/{id}/credentials` gives the whole configuration, so the
   issuer and the scopes are repeated.

With a configured issuer the gateway skips the protected resource metadata
and sends no `resource` parameter. Entra's v2.0 endpoints
refuse a `resource` other than the scopes' resource (`AADSTS9010010`),
and the server's URL is not `api://workiq.svc.cloud.microsoft`. It reads
Entra's metadata through OpenID Connect Discovery: for the tenant-specific
`/v2.0` authority, the RFC 8414 URL answered `404` and the OpenID Connect
URL the metadata (checked 2026-12-03).

## Blocker: Entra does not announce PKCE

Entra supports PKCE with S256, but its metadata leaves out
`code_challenge_methods_supported`. The OAuth client of
`@fundusstack/server-sdk/secrets` requires that member to name `S256` and refuses
the target otherwise (`oauth_target_unsupported`, "The authorization server
does not offer S256 PKCE."). So nobody can connect to this server through
the gateway until `@fundusstack/server-sdk/secrets` accepts such an issuer, for example
by an option of `discoverOAuthTarget` that the product sets for a configured
issuer, and the gateway uses that version. The template and the
registration are ready for it. Until then the template is opt-in, like
the ServiceNow one (FUN-87): an installation that wants it now, to
register the server and prepare its configuration, lists the file in
`templates.files`. It moves into the shipped catalog
(`src/constants/`) once a person has connected through the
gateway and called a tool (the manual check below).

## Manual check, 2026-12-02 and 2026-12-03

Against the real server and Entra, without an account:

```text
POST https://workiq.svc.cloud.microsoft/mcp   (initialize, MCP-Protocol-Version: 2026-07-28)
→ 401, WWW-Authenticate: Bearer ..., resource_metadata="https://workiq.svc.cloud.microsoft/.well-known/oauth-protected-resource/mcp"

GET https://workiq.svc.cloud.microsoft/.well-known/oauth-protected-resource/mcp
→ 200 { "resource": "https://workiq.svc.cloud.microsoft/mcp",
        "authorization_servers": ["https://login.microsoftonline.com/organizations/v2.0"],
        "scopes_supported": ["fdcc1f02-fc51-4226-8753-f668596af7f7/WorkIQAgent.Ask"],
        "bearer_methods_supported": ["header"], "resource_name": "Work IQ" }

GET https://login.microsoftonline.com/.well-known/oauth-authorization-server/<tenant ID>/v2.0
→ 404 (no RFC 8414 document)

GET https://login.microsoftonline.com/<tenant ID>/v2.0/.well-known/openid-configuration
→ 200 { "issuer": "https://login.microsoftonline.com/<tenant ID>/v2.0",
        "authorization_endpoint": ".../<tenant ID>/oauth2/v2.0/authorize",
        "token_endpoint": ".../<tenant ID>/oauth2/v2.0/token",
        "response_types_supported": ["code", ...],
        "token_endpoint_auth_methods_supported": ["client_secret_post", "private_key_jwt", "client_secret_basic", ...] }
        (no code_challenge_methods_supported, grant_types_supported, registration_endpoint)
```

The endpoint exists, takes MCP over HTTP `POST`, and announces its
authorization server the way MCP's authorization specification asks for.
Entra's tenant metadata passes every check of the gateway's OAuth client
but the PKCE one (see the blocker above). Not checked yet, because it needs
that fix and a Microsoft 365 tenant with Work IQ: the sign-in through the
gateway, a token refresh, the negotiated protocol version (Microsoft's tool
reference cites MCP 2025-11-25, which the gateway speaks after an `initialize`),
`tools/list` and one reading call.

## Sources (read 2026-12-02)

Entra's metadata was read on 2026-12-03 at the tenant-specific OpenID
Connect Discovery URL above.

1. Microsoft Learn, "Connect and use Work IQ in Claude" (updated 2026-11-18):
   <https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/claude>
2. Microsoft Learn, "Work IQ MCP tool reference" (updated 2026-11-20):
   <https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/mcp/tool-reference>
3. Microsoft Learn, "Understand MCP server options in Agent 365" (updated 2026-11-19):
   <https://learn.microsoft.com/en-us/microsoft-agent-365/tooling-servers-overview>
4. Microsoft Learn, "Microsoft MCP Server for IT Admins" overview and get started (updated 2026-11-25):
   <https://learn.microsoft.com/en-us/graph/mcp-server/overview>,
   <https://learn.microsoft.com/en-us/graph/mcp-server/get-started>
5. Microsoft Learn, "Client ID Metadata Documents in Microsoft Entra ID" (preview, updated 2026-11-19):
   <https://learn.microsoft.com/en-us/entra/agent-id/client-id-metadata-documents>
6. Microsoft Learn, "Work IQ permissions reference" (updated 2026-10-30):
   <https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/permissions>
7. Microsoft Learn, "SharePoint Tools for Work IQ", permissions and path visibility (updated 2026-10-30):
   <https://learn.microsoft.com/en-us/microsoft-365/copilot/extensibility/work-iq/sharepoint-iq>
