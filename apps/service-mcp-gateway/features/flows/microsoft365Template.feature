Feature: The catalog template for Microsoft 365
  Microsoft's Work IQ MCP server has an opt-in template: an installation
  lists .docs/templates/microsoft-365.json in templates.files, as the test
  configuration does (FUN-86, .docs/templates/microsoft-365.md). It is not
  shipped until a person can connect through the gateway: Entra's metadata
  does not announce S256 PKCE, which the OAuth client requires. Each person
  signs in with their own Microsoft Entra ID account through a client the
  installation registers in its Entra tenant, at the authority of that
  tenant, whose ID the registration gives. The template recommends the
  reading tools for everyone and the writing ones for selected teams, one
  group for each kind of change. The features cannot reach Microsoft, so
  they register a stub of it, "stub-microsoft-365", with the same OAuth
  setup and recommendations on the stub MCP server.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"

  @operation:getTemplate:200
  Scenario: The template file names Microsoft's server and its OAuth setup
    When "alice" calls GET "/v1/templates/microsoft-365" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/vendor" is "Microsoft"
    And the response value "/data/attributes/checkedAt" is "2026-12-02"
    And the response value "/data/attributes/transport" is "streamable_http"
    And the response value "/data/attributes/url/pattern" is "https://workiq.svc.cloud.microsoft/mcp"
    And the response value "/data/attributes/url/variables/0/name" is "tenantId"
    And the response has no value "/data/attributes/url/variables/1"
    And the response value "/data/attributes/credentialMode" is "oauth_per_person"
    And the response value "/data/attributes/oauth/authorizationServer/discovery" is "issuer"
    And the response value "/data/attributes/oauth/authorizationServer/issuer" matches "^https://login\.microsoftonline\.com/\{tenantId\}/v2\.0$"
    And the response value "/data/attributes/oauth/clientRegistration" is "pre_registered"
    And the response value "/data/attributes/oauth/scopes" is '["api://workiq.svc.cloud.microsoft/WorkIQAgent.Ask","api://workiq.svc.cloud.microsoft/WorkIQ.Read","offline_access"]'
    And the response value "/data/attributes/suggestedPrefix" is "m365"
    And the response value "/data/attributes/recommendedPermissions/0/id" is "read"
    And the response value "/data/attributes/recommendedPermissions/0/audience" is "everyone"
    And the response value "/data/attributes/recommendedPermissions/0/tools" is '["fetch","fetch_blob","call_function","ask","retrieve","list_agents","get_schema","search_paths"]'
    And the response value "/data/attributes/recommendedPermissions/1/id" is "write"
    And the response value "/data/attributes/recommendedPermissions/1/audience" is "selected_teams"
    And the response value "/data/attributes/recommendedPermissions/1/tools" is '["create_entity","update_entity"]'
    And the response value "/data/attributes/recommendedPermissions/2/id" is "delete"
    And the response value "/data/attributes/recommendedPermissions/2/audience" is "selected_teams"
    And the response value "/data/attributes/recommendedPermissions/2/tools" is '["delete_entity"]'
    And the response value "/data/attributes/recommendedPermissions/3/id" is "act"
    And the response value "/data/attributes/recommendedPermissions/3/audience" is "selected_teams"
    And the response value "/data/attributes/recommendedPermissions/3/tools" is '["do_action"]'
    And the response has no value "/data/attributes/recommendedPermissions/4"
    And the response value "/data/attributes/description/de" matches "^E-Mail, Kalender, Teams"

  @platform @operation:createServer:201 @operation:getServerCredentials:200 @operation:updateServerCredentials:200
  Scenario: A server registered from the template signs in at its tenant's authority
    Given "acme" has the platform secret "secret://oauth/M365_CLIENT_SECRET" with the value "secret-of-m365"
    And "alice" has the right "use" on the secret folder "/oauth" of "acme"
    And an MCP server "workiq" that wants a token and has the tools "fetch, ask, do_action"
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "owner": { "type": "user", "id": "{alice}" },
        "template": { "id": "stub-microsoft-365",
          "variables": { "port": "{workiqPort}", "tenantId": "4f0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b" } } } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/attributes/name" is "Stub Microsoft 365"
    And the response value "/data/attributes/prefix" is "m365"
    And the response value "/data/attributes/credentialMode" is "oauth_per_person"
    And the response value "/data/attributes/status" is "discovery_pending"
    And the response value "/data/attributes/discoveryNextStep" is "connect_account"
    And I remember the response value "/data/id" as "server"
    When "alice" calls GET "/v1/servers/{server}/credentials" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/oauth/issuer" is "https://login.microsoftonline.com/4f0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b/v2.0"
    And the response value "/data/attributes/oauth/scopes" is '["api://workiq.svc.cloud.microsoft/WorkIQAgent.Ask","api://workiq.svc.cloud.microsoft/WorkIQ.Read","offline_access"]'
    And the response value "/data/attributes/oauth/clientId" is "null"
    And I remember the response header "etag" as "credentialsEtag"
    When "alice" calls PATCH "/v1/servers/{server}/credentials" on "mcp-gateway" with the header "If-Match" "{credentialsEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{server}", "attributes": { "oauth": {
        "issuer": "https://login.microsoftonline.com/4f0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b/v2.0",
        "clientId": "6a1f2e3d-4c5b-4a69-8778-9a0b1c2d3e4f",
        "clientSecretReference": "secret://oauth/M365_CLIENT_SECRET",
        "tokenEndpointAuthMethod": "client_secret_post",
        "scopes": ["api://workiq.svc.cloud.microsoft/WorkIQAgent.Ask", "api://workiq.svc.cloud.microsoft/WorkIQ.Read", "offline_access"] } } } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/oauth/clientId" is "6a1f2e3d-4c5b-4a69-8778-9a0b1c2d3e4f"

  Scenario Outline: A registration needs the directory's tenant ID as a lowercase GUID
    Given "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "workiq" that wants a token and has the tools "fetch"
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "owner": { "type": "user", "id": "{alice}" },
        "template": { "id": "stub-microsoft-365", "variables": { "port": "{workiqPort}"<tenant> } } } } }
      """
    Then the response status is 400
    And the response value "/errors/0/source/pointer" is "/data/attributes/template/variables/tenantId"
    And the MCP server "workiq" received 0 requests

    @operation:createServer:400
    Examples:
      | tenant                                                   |
      |                                                          |
      | , "tenantId": "common"                                   |
      | , "tenantId": "organizations"                            |
      | , "tenantId": "4F0C1A2B-3C4D-4E5F-8A9B-0C1D2E3F4A5B"     |
      | , "tenantId": ".."                                       |

  @operation:listRecommendedPermissions:200
  Scenario: The recommendations keep reading, writing, deleting and acting apart
    Given "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "workiq" with the tools "fetch, fetch_blob, call_function, ask, list_agents, get_schema, search_paths, create_entity, update_entity, delete_entity, do_action"
    And "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "prefix": "workiq", "owner": { "type": "user", "id": "{alice}" },
        "template": { "id": "stub-microsoft-365",
          "variables": { "port": "{workiqPort}", "tenantId": "4f0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b" } } } } }
      """
    And the response status is 201
    And I remember the response value "/data/id" as "server"
    When "alice" calls GET "/v1/servers/{server}/recommended-permissions" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{server}.read, {server}.write, {server}.delete, {server}.act" in this order
    And the response value "/data/0/attributes/tools/0/exposedName" is "workiq__fetch"
    And the response value "/data/0/attributes/missingTools" is '["retrieve"]'
    And the response value "/data/1/attributes/tools/1/exposedName" is "workiq__update_entity"
    And the response value "/data/2/attributes/tools/0/exposedName" is "workiq__delete_entity"
    And the response value "/data/3/attributes/tools/0/exposedName" is "workiq__do_action"
    And the response value "/data/3/attributes/missingTools" is '[]'
