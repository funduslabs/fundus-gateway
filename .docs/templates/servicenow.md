# Catalog template: ServiceNow

The template `servicenow` ([`servicenow.json`](./servicenow.json), FUN-87) registers ServiceNow's own MCP server. Vendor data checked on
**2026-12-02** and **2026-12-03**.

## Status: opt-in, not shipped

The vendor's server exists, but no client has yet been shown to call it,
and two of its answers do not fit the gateway (see "What fails today").
The template is therefore **not part of the shipped catalog**: an
installation that wants it lists the file in `templates.files`, the way the features load it. It moves into
`src/constants/` once the manual check below succeeds. This
was decided as the more restrictive option and can be revisited by the
product owner.

## Findings

| Question                 | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Sources         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| Vendor-maintained server | Yes: the **MCP Server Console** (plugin `sn_mcp_server`) serves MCP servers from the customer's own instance. ServiceNow hosts it; nobody else has to run a server.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [1] [2] [3]     |
| Endpoint                 | `https://<instance>.service-now.com/sncapps/mcp-server/mcp/<server-name>`; the Quickstart server is `sn_mcp_server_default`. Other servers are created per instance, and the console generates their names from their labels.                                                                                                                                                                                                                                                                                                                                                                                                                                | [1] [3] [4]     |
| Transport                | Streamable HTTP; a single JSON response by default, SSE optional for streaming; no stdio.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | [1] [5]         |
| MCP protocol version     | **Not documented for the server.** ServiceNow's documentation states no version. A Zurich Patch 4 community FAQ names 2025-06-18, apparently for ServiceNow's MCP _client_, so it says nothing about the server. Nothing states 2026-07-28; the gateway falls back to 2025-03-26 to 2025-11-25 for a server that does not speak it.                                                                                                                                                                                                                                                                                                                          | [1] [6]         |
| Authorization            | OAuth 2.0 authorization code grant only (no client credentials), so every call acts as a ServiceNow user and its roles and ACLs apply. Authorization `https://<instance>.service-now.com/oauth_auth.do`, token `/oauth_token.do`, revocation `/oauth_revoke.do`; token endpoint authentication `client_secret_post`; scope `mcp_server`. The inbound integration must issue **JWT** access tokens (the servers reject opaque ones) and must not restrict access to the APIs of a selected scope, or no tools are listed.                                                                                                                                     | [1] [2] [3] [4] |
| Discovery metadata       | ServiceNow's documentation gives the endpoints explicitly for a manually registered client. A spike against an Australia instance with Now Assist (2026-10-14) found protected resource metadata (RFC 9728) at `/.well-known/oauth-protected-resource/<mcp path>`, naming the MCP URL itself as authorization server, and authorization server metadata (RFC 8414) at `/.well-known/oauth-authorization-server/<mcp path>` with `/oauth_auth.do`, `/oauth_token.do`, PKCE S256 and no `registration_endpoint`; its `issuer` is the bare instance URL, not the URL it was found under. Whether the metadata is also served at the host root was not reported. | [1] [10]        |
| Unauthenticated requests | The same spike: a request without a token gets `302` to `/auth_redirect.do`, not `401` with `WWW-Authenticate` as MCP requires.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | [10]            |
| Client registration      | An OAuth inbound integration of the Machine Identity Console (roles `oauth_admin`, `mi_admin` or `admin`). No dynamic client registration. Client ID metadata documents (CIMD) from Zurich Patch 7 or Australia Patch 1, each approved by an administrator.                                                                                                                                                                                                                                                                                                                                                                                                  | [1] [2] [3] [4] |
| Intended use             | The FAQ reportedly positions the Quickstart server for proofs of concept and non-production use (quoted in review; the page refuses automated reads). The template's descriptions say so.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | [5]             |
| Release and licence      | Zurich or later (MCP Apps from Zurich Patch 9 or Australia Patch 2); a Now Assist or AI Native entitlement; not available on personal developer instances.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | [2] [3]         |
| Quickstart tools         | Available by default depending on the applications installed (ServiceNow Otto for ITSM, for CSM): `lookup_incident_records` and `incident_summarization` (ITSM), `lookup_case_records` and `case_summarization` (CSM; the FAQ also names HRSD). The tools page also lists `lookup_kb_records` and `email_recommendation`; which tools the Quickstart server holds is not listed, so the template recommends only the incident and case tools the configuration guide names for it.                                                                                                                                                                           | [1] [5] [8]     |
| Data processing          | MCP Server Console transfers data from the instance to a central ServiceNow environment, possibly in another data centre region and at a third-party cloud provider such as Microsoft Azure; ServiceNow uses inputs and outputs to improve its technologies unless the customer opts out.                                                                                                                                                                                                                                                                                                                                                                    | [9]             |
| Limits                   | Tool-call payloads: requests above 26 KB and responses above 64 KB are refused from Brazil Patch 1, Australia Patch 7 and Zurich Patch 13 (configuration guide; the FAQ reportedly says responses are not capped, which this later restriction contradicts). The rate limit is fixed.                                                                                                                                                                                                                                                                                                                                                                        | [1] [5]         |

## Decisions in the template

- **The Quickstart server only.** Placeholders stand only in the host,
  and the tools of every other console server are chosen per instance, so there
  is nothing to recommend for them. Such a server is registered without a
  template, or from a template file of the installation (`templates.files`).
- **`instance`** allows the instance name only (lowercase letters, digits and
  inner hyphens, no dots), so the host always ends in `.service-now.com`.
  Instances on other domains (for example government clouds) are out of scope.
- **`oauth_per_person`** with the instance as a fixed **issuer**
  (`https://<instance>.service-now.com`, the `issuer` the metadata names), a
  **pre-registered** client (the inbound integration works on every supported
  release; the gateway's OAuth client offers no CIMD) and the scope
  `mcp_server`. A registration takes the filled issuer and the scope into the
  server's OAuth configuration; the administrator then sets the
  client on the server's credentials. Discovery by the protected resource
  metadata would fail, because its authorization server (the MCP URL) and the
  metadata's `issuer` (the instance) differ, and a client secret goes only to a
  fixed issuer anyway.
- **Recommended permissions:** incidents for `everyone` (each person sees only
  what ServiceNow lets them see), HR and customer service cases for
  `selected_teams`, since they hold personal data. Names a server does not list
  are shown as missing, so a wrong or changed name grants nothing.
- **The descriptions name the data transfer** to ServiceNow's central
  environment, so the approver sees it before incident or case data flows,
  and the Quickstart server's intended non-production use.

## Setting it up

1. In ServiceNow, activate the Quickstart server.
2. In the gateway, list `servicenow.json` in `templates.files` and register
   the server from the template with the instance name.
3. On the server's page, open **Credentials → OAuth client** and copy the
   **Redirect URI**.
4. In ServiceNow, create an OAuth inbound integration in the Machine
   Identity Console: authorization code grant, token format **JWT**, that
   redirect URL, and "access only to APIs in selected scope" cleared (the
   MCP server lists no tools otherwise; it also means the token is not
   limited to the MCP APIs, and the person's roles and ACLs are the only
   bound).
5. Enter the client in the same place: client ID, the instance
   `https://<instance>.service-now.com` as issuer (the template filled it
   in), "Secret in the request body (client_secret_post)", and the platform
   secret that holds the client secret. The template's scope stays.

   Through the API it is `PATCH /v1/servers/{id}/credentials` with
   `If-Match`. The `oauth` object replaces the configuration, so repeat the
   template's issuer and scope:

   ```json
   {
     "data": {
       "type": "server-credentials",
       "id": "<server id>",
       "attributes": {
         "oauth": {
           "issuer": "https://<instance>.service-now.com",
           "clientId": "<client id>",
           "clientSecretReference": "secret://<folder>/<NAME>",
           "tokenEndpointAuthMethod": "client_secret_post",
           "scopes": ["mcp_server"]
         }
       }
     }
   }
   ```

## What fails today

In the order a registration meets them, from the spike [10] and its
follow-up [11] (one demo instance, 2026-10-14):

1. **`302` instead of `401`.** A request without a token is redirected to
   `/auth_redirect.do`. The gateway follows only `307`/`308` to the same
   origin, so the registration's discovery fails with
   `422` `discovery_failed` (`upstream_redirect_refused`) and nothing is
   stored. With a `401`, the server would wait with `connect_account`. A fix would recognise such a redirect, for a server with
   protected resource metadata, as wanting a credential, without following
   it (gateway).
2. **Authorization server metadata.** With the instance as issuer,
   `@fundusstack/server-sdk/secrets` reads
   `https://<instance>.service-now.com/.well-known/oauth-authorization-server`,
   then `/.well-known/openid-configuration`. The spike observed the metadata
   under the MCP path; whether the root serves it is unknown, and without it
   connecting fails with `oauth_discovery_failed`. The observed metadata
   also has `registration_endpoint: null`, which the client's metadata
   schema refuses as malformed (it accepts the field absent, not `null`).
   Discovery through the protected resource metadata would also fail: it
   names the MCP URL as authorization server, while the metadata's `issuer`
   is the instance, and the client checks that they are equal. Fixes would
   accept `null` for optional metadata fields and let a pinned issuer's
   metadata be read at the path-suffixed URL (`@fundusstack/server-sdk/secrets`).
3. **MCP itself.** After the spike's client completed consent and the token
   exchange, every authenticated `initialize` got an HTML "Page not found".
   Its author put this down to the instance's server not being provisioned
   or licensed; that is a hypothesis, not a finding. No public report shows
   a working `tools/list`, and the MCP protocol version is undocumented.

## Manual check before shipping

Needs an instance with a Now Assist entitlement:

1. Set the server up as above.
2. Note whether the MCP endpoint answers `401` or `302` without a token and
   whether the instance serves authorization server metadata at the root.
3. Connect an account and confirm an authenticated `tools/list` and one
   `tools/call`, listing the four tool names above, and note the protocol
   version the instance speaks.
4. Record the release, patch and plugin version, the date and the result
   here, raise the template's `version` with every change, and move the
   template into the shipped catalog.

## Sources

Checked on 2026-12-02; the metadata findings [10], [11] and the OAuth setup on 2026-12-03. The ServiceNow Community pages [5] and [6] refuse automated reads; what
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
11. Siphon, pull request #106 "fix(mcpoauth): log in to ServiceNow's official MCP server (redirect challenge, pinned issuer)" (2026-10-14), <https://github.com/olafkfreund/siphon/pull/106>
