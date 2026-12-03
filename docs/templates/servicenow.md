# Catalog template: ServiceNow

The template `servicenow` (`apps/service-mcp-gateway/src/modules/templates/data/serviceNowTemplate.ts`,
FUN-87, ADR 0010) registers ServiceNow's own MCP server. Vendor data checked
on **2026-12-02** and **2026-12-03**.

## Findings

| Question                 | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Sources         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| Vendor-maintained server | Yes: the **MCP Server Console** (plugin `sn_mcp_server`) serves MCP servers from the customer's own instance. ServiceNow hosts it; nobody else has to run a server.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [1] [2] [3]     |
| Endpoint                 | `https://<instance>.service-now.com/sncapps/mcp-server/mcp/<server-name>`; the Quickstart server is `sn_mcp_server_default`. Other servers are created per instance, and the console generates their names from their labels.                                                                                                                                                                                                                                                                                                                                                                                                                                | [1] [3] [4]     |
| Transport                | Streamable HTTP; a single JSON response by default, SSE optional for streaming; no stdio.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | [1] [5]         |
| MCP protocol version     | **Not documented for the server.** ServiceNow's documentation states no version. A Zurich Patch 4 community FAQ names 2025-06-18, apparently for ServiceNow's MCP _client_, so it says nothing about the server. Nothing states 2026-07-28, which the gateway requires of every upstream server (ADR 0002 §2.1, ADR 0008).                                                                                                                                                                                                                                                                                                                                   | [1] [6]         |
| Authorization            | OAuth 2.0 authorization code grant only (no client credentials), so every call acts as a ServiceNow user and its roles and ACLs apply. Authorization `https://<instance>.service-now.com/oauth_auth.do`, token `/oauth_token.do`, revocation `/oauth_revoke.do`; token endpoint authentication `client_secret_post`; scope `mcp_server`. The inbound integration must issue **JWT** access tokens (the servers reject opaque ones) and must not restrict access to the APIs of a selected scope, or no tools are listed.                                                                                                                                     | [1] [2] [3] [4] |
| Discovery metadata       | ServiceNow's documentation gives the endpoints explicitly for a manually registered client. A spike against an Australia instance with Now Assist (2026-10-14) found protected resource metadata (RFC 9728) at `/.well-known/oauth-protected-resource/<mcp path>`, naming the MCP URL itself as authorization server, and authorization server metadata (RFC 8414) at `/.well-known/oauth-authorization-server/<mcp path>` with `/oauth_auth.do`, `/oauth_token.do`, PKCE S256 and no `registration_endpoint`; its `issuer` is the bare instance URL, not the URL it was found under. Whether the metadata is also served at the host root was not reported. | [1] [10]        |
| Unauthenticated requests | The same spike: a request without a token gets `302` to `/auth_redirect.do`, not `401` with `WWW-Authenticate` as MCP requires.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | [10]            |
| Client registration      | An OAuth inbound integration of the Machine Identity Console (roles `oauth_admin`, `mi_admin` or `admin`). No dynamic client registration. Client ID metadata documents (CIMD) from Zurich Patch 7 or Australia Patch 1, each approved by an administrator.                                                                                                                                                                                                                                                                                                                                                                                                  | [1] [2] [3] [4] |
| Release and licence      | Zurich or later (MCP Apps from Zurich Patch 9 or Australia Patch 2); a Now Assist or AI Native entitlement; not available on personal developer instances.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | [2] [3]         |
| Quickstart tools         | Available by default depending on the applications installed (ServiceNow Otto for ITSM, for CSM): `lookup_incident_records` and `incident_summarization` (ITSM), `lookup_case_records` and `case_summarization` (CSM; the FAQ also names HRSD). The tools page also lists `lookup_kb_records` and `email_recommendation`; which tools the Quickstart server holds is not listed, so the template recommends only the incident and case tools the configuration guide names for it.                                                                                                                                                                           | [1] [5] [8]     |
| Data processing          | MCP Server Console transfers data from the instance to a central ServiceNow environment, possibly in another data centre region and at a third-party cloud provider such as Microsoft Azure; ServiceNow uses inputs and outputs to improve its technologies unless the customer opts out.                                                                                                                                                                                                                                                                                                                                                                    | [9]             |
| Limits                   | Tool-call payloads: requests above 26 KB and responses above 64 KB are refused from Brazil Patch 1, Australia Patch 7 and Zurich Patch 13 (configuration guide; the FAQ reportedly says responses are not capped, which this later restriction contradicts). The rate limit is fixed.                                                                                                                                                                                                                                                                                                                                                                        | [1] [5]         |

## Decisions in the template

- **The Quickstart server only.** Placeholders stand only in the host (ADR 0010 §2),
  and the tools of every other console server are chosen per instance, so there
  is nothing to recommend for them. Such a server is registered without a
  template, or from a template file of the installation (`templates.files`).
- **`instance`** allows the instance name only (lowercase letters, digits and
  inner hyphens, no dots), so the host always ends in `.service-now.com`.
  Instances on other domains (for example government clouds) are out of scope.
- **`oauth_per_person`** with the instance as a fixed **issuer**
  (`https://<instance>.service-now.com`, the `issuer` the metadata names), a
  **pre-registered** client (the inbound integration works on every supported
  release; the gateway's OAuth client offers no CIMD, ADR 0025 §1) and the scope
  `mcp_server`. A registration takes the filled issuer and the scope into the
  server's OAuth configuration (ADR 0025 §1); the administrator then sets the
  client on the server's credentials. Discovery by the protected resource
  metadata would fail, because its authorization server (the MCP URL) and the
  metadata's `issuer` (the instance) differ, and a client secret goes only to a
  fixed issuer anyway.
- **Recommended permissions:** incidents for `everyone` (each person sees only
  what ServiceNow lets them see), HR and customer service cases for
  `selected_teams`, since they hold personal data. Names a server does not list
  are shown as missing (ADR 0010 §6), so a wrong or changed name grants nothing.
- **The descriptions name the data transfer** to ServiceNow's central
  environment, so the approver sees it before incident or case data flows.

## Setting it up

1. In ServiceNow, activate the Quickstart server and create an OAuth inbound
   integration in the Machine Identity Console: authorization code grant,
   token format **JWT**, "access only to APIs in selected scope" cleared, the
   scope `mcp_server`, and as redirect URL the `oauth.redirectUri` the
   gateway shows on the server's credentials.
2. Register the server from the template with the instance name.
3. Set the client on the server's credentials (`PATCH /v1/servers/{id}/credentials`):
   `issuer` as the template filled it, `clientId`, `clientSecretReference` (a
   secret reference, never the value) and `tokenEndpointAuthMethod`
   `client_secret_post`. With `connections.allowedHosts`, add the instance's host.

## Open before the template is usable

The OAuth setup the gateway needs is complete since FUN-82. The vendor's
server may still not work with the gateway; these follow-ups are outside the
template:

- **`302` instead of `401`** (if the spike [10] holds for current releases):
  the gateway follows only `307`/`308` to the same origin, so the
  registration's discovery fails with `422` `discovery_failed`
  (`upstream_redirect_refused`) and nothing is stored. A fix would treat
  such a redirect, for a server with protected resource metadata, as
  wanting a credential (gateway, ADR 0002 §6.4, ADR 0008).
- **Authorization server metadata at the host root:** with the instance as
  issuer, `@funduslabs/secrets` reads
  `https://<instance>.service-now.com/.well-known/oauth-authorization-server`
  (then `openid-configuration`). The spike found the metadata only under the
  MCP path. If the root has none, connecting fails with
  `oauth_discovery_failed`; a fix would let a pinned issuer's metadata be read
  at the path-suffixed URL, as the spike's client does (`@funduslabs/secrets`).
- **A manual check against a real instance** (needs a Now Assist entitlement):
  1. Activate the Quickstart server and create the inbound integration
     (authorization code grant, JWT, the gateway's redirect URL, scope
     `mcp_server`).
  2. Register a server from the template, connect an account and confirm that
     the instance answers an authenticated `tools/list` and one `tools/call`
     with MCP 2026-07-28 and lists the four tool names above.
     Note whether the instance answers `401` or `302` and whether it serves
     authorization server metadata at the host root.
  3. Record the release, patch and plugin version, the date and the result here and raise the template's `version`
     with every change.

## Sources

Checked on 2026-12-02; the metadata findings [10] and the OAuth setup on 2026-12-03. The ServiceNow Community pages [5] and [6] refuse automated reads; what
they say was taken from search results quoting them.

1. ServiceNow, "Configure an MCP client to connect to an MCP server" (Brazil, updated 2026-07-29), <https://www.servicenow.com/docs/r/intelligent-experiences/configure-client-connect-server.html>
2. Arcade, "Connect a ServiceNow Hosted MCP Server" (updated 2026-12-02), <https://docs.arcade.dev/en/operate/governance/remote-mcp-servers/servicenow>
3. Moveworks, "Set Up a ServiceNow MCP Server with Subflows and Actions", <https://docs.moveworks.com/tool-studio/mcp-workspace/servicenow-mcp-with-subflows-and-actions>
4. CloudsPress, "ServiceNow MCP OAuth Setup" (2026-09-30), <https://www.cloudspress.com/how-to-configure-oauth-for-a-servicenow-mcp-server/>
5. ServiceNow Community, "MCP Server Console FAQ", <https://www.servicenow.com/community/servicenow-otto-articles/mcp-server-console-faq/ta-p/3550125>
6. ServiceNow Community, "Enable MCP and A2A for your agentic workflows – with FAQs [Updated: Zurich Patch 4]", <https://www.servicenow.com/community/servicenow-otto-articles/enable-mcp-and-a2a-for-your-agentic-workflows-with-faqs-updated/ta-p/3373907>
7. dtwo, "Configure the ServiceNow MCP Server" (updated 2026-08-23), <https://docs.dtwo.ai/docs/mcp-server-servicenow>
8. ServiceNow, "MCP Server Console tools" (Brazil, updated 2026-09-10), <https://www.servicenow.com/docs/r/intelligent-experiences/mcp-server-tools.html>
9. ServiceNow, "MCP Server Console" overview, "Data Processing" (Zurich, updated 2026-07-29), <https://www.servicenow.com/docs/r/zurich/intelligent-experiences/mcp-platform-manager-landing.html>
10. Siphon (an open-source MCP gateway), issue #104 "ServiceNow official MCP server: OAuth login can't start (302 instead of 401)" (2026-10-14), <https://github.com/olafkfreund/siphon/issues/104>
