# Catalog template: ServiceNow

The template `servicenow` (`apps/service-mcp-gateway/src/modules/templates/data/serviceNowTemplate.ts`,
FUN-87, ADR 0010) registers ServiceNow's own MCP server. Vendor data checked
on **2026-12-02**.

## Findings

| Question                 | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Sources         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- |
| Vendor-maintained server | Yes: the **MCP Server Console** (plugin `sn_mcp_server`) serves MCP servers from the customer's own instance. ServiceNow hosts it; nobody else has to run a server.                                                                                                                                                                                                                                                                                                                                                      | [1] [2] [3]     |
| Endpoint                 | `https://<instance>.service-now.com/sncapps/mcp-server/mcp/<server-name>`; the Quickstart server is `sn_mcp_server_default`. Other servers are created per instance, and the console generates their names from their labels.                                                                                                                                                                                                                                                                                            | [1] [3] [4]     |
| Transport                | Streamable HTTP; a single JSON response by default, SSE optional for streaming; no stdio.                                                                                                                                                                                                                                                                                                                                                                                                                                | [1] [5]         |
| MCP protocol version     | **Not documented.** A ServiceNow article on the Zurich Patch 4 plugin names 2025-06-18; nothing states 2026-07-28, which the gateway requires of every upstream server (ADR 0002 §2.1, ADR 0008).                                                                                                                                                                                                                                                                                                                        | [6]             |
| Authorization            | OAuth 2.0 authorization code grant only (no client credentials), so every call acts as a ServiceNow user and its roles and ACLs apply. Authorization `https://<instance>.service-now.com/oauth_auth.do`, token `/oauth_token.do`, revocation `/oauth_revoke.do`; token endpoint authentication `client_secret_post`; scope `mcp_server`. The inbound integration must issue **JWT** access tokens (the servers reject opaque ones) and must not restrict access to the APIs of a selected scope, or no tools are listed. | [1] [2] [3] [4] |
| Discovery metadata       | Inbound integrations publish no OAuth or OpenID Connect discovery metadata; no source mentions OAuth protected resource metadata (RFC 9728) for the MCP endpoint.                                                                                                                                                                                                                                                                                                                                                        | [2]             |
| Client registration      | An OAuth inbound integration of the Machine Identity Console (roles `oauth_admin`, `mi_admin` or `admin`). No dynamic client registration. Client ID metadata documents (CIMD) from Zurich Patch 7 or Australia Patch 1, each approved by an administrator.                                                                                                                                                                                                                                                              | [1] [2] [3] [4] |
| Release and licence      | Zurich or later (MCP Apps from Zurich Patch 9 or Australia Patch 2); a Now Assist or AI Native entitlement; not available on personal developer instances.                                                                                                                                                                                                                                                                                                                                                               | [2] [3]         |
| Quickstart tools         | Depend on the installed Now Assist applications: with Now Assist for ITSM `lookup_incident_records` and `incident_summarization`; with HRSD or CSM also `lookup_case_records` and `case_summarization`. ServiceNow's documentation names them only as "Look up Incident Records", "Case summarization" and so on, so the names come from secondary sources.                                                                                                                                                              | [1] [7]         |
| Limits                   | Requests above 26 KB and responses above 64 KB are refused (Brazil Patch 1, Australia Patch 7, Zurich Patch 13); the rate limit is fixed.                                                                                                                                                                                                                                                                                                                                                                                | [1]             |

## Decisions in the template

- **The Quickstart server only.** Placeholders stand only in the host (ADR 0010 §2),
  and the tools of every other console server are chosen per instance, so there
  is nothing to recommend for them. Such a server is registered without a
  template, or from a template file of the installation (`templates.files`).
- **`instance`** allows the instance name only (lowercase letters, digits and
  inner hyphens, no dots), so the host always ends in `.service-now.com`.
  Instances on other domains (for example government clouds) are out of scope.
- **`oauth_per_person`** with the instance as a fixed **issuer**, since there is
  no metadata to discover, a **pre-registered** client (the inbound integration
  works on every supported release; CIMD needs newer patches and an approval
  anyway) and the scope `mcp_server`.
- **Recommended permissions:** incidents for `everyone` (each person sees only
  what ServiceNow lets them see), HR and customer service cases for
  `selected_teams`, since they hold personal data. Names a server does not list
  are shown as missing (ADR 0010 §6), so a wrong or changed name grants nothing.

## Open before the template is usable

- **OAuth setup the template schema cannot express yet:** the authorization and
  token endpoints (`/oauth_auth.do`, `/oauth_token.do`, not discoverable), the
  token endpoint authentication `client_secret_post` and the need for JWT
  access tokens. They belong to the credentials work (FUN-77, FUN-82); the
  template is completed when the schema can hold them.
- **A manual check against a real instance** (needs a Now Assist entitlement):
  1. Activate the Quickstart server and create the inbound integration
     (authorization code grant, JWT, the gateway's redirect URL, scope
     `mcp_server`).
  2. Register a server from the template, connect an account and confirm that
     the instance answers MCP 2026-07-28 and lists the four tool names above.
  3. Record the date and the result here and raise the template's `version`
     with every change.

## Sources

Checked on 2026-12-02. The ServiceNow Community pages [5] and [6] refuse automated reads; what
they say was taken from search results quoting them.

1. ServiceNow, "Configure an MCP client to connect to an MCP server" (Brazil, updated 2026-07-29), <https://www.servicenow.com/docs/r/intelligent-experiences/configure-client-connect-server.html>
2. Arcade, "Connect a ServiceNow Hosted MCP Server" (updated 2026-12-02), <https://docs.arcade.dev/en/operate/governance/remote-mcp-servers/servicenow>
3. Moveworks, "Set Up a ServiceNow MCP Server with Subflows and Actions", <https://docs.moveworks.com/tool-studio/mcp-workspace/servicenow-mcp-with-subflows-and-actions>
4. CloudsPress, "ServiceNow MCP OAuth Setup" (2026-09-30), <https://www.cloudspress.com/how-to-configure-oauth-for-a-servicenow-mcp-server/>
5. ServiceNow Community, "MCP Server Console FAQ", <https://www.servicenow.com/community/servicenow-otto-articles/mcp-server-console-faq/ta-p/3550125>
6. ServiceNow Community, "Enable MCP and A2A for your agentic workflows – with FAQs [Updated: Zurich Patch 4]", <https://www.servicenow.com/community/servicenow-otto-articles/enable-mcp-and-a2a-for-your-agentic-workflows-with-faqs-updated/ta-p/3373907>
7. dtwo, "Configure the ServiceNow MCP Server" (updated 2026-08-23), <https://docs.dtwo.ai/docs/mcp-server-servicenow>
