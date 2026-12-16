Feature: The ServiceNow catalog template
  ServiceNow's own MCP server, the Quickstart server of the MCP Server
  Console on the organisation's instance, has an opt-in template: an
  installation lists .docs/templates/servicenow.json in templates.files, as
  the test configuration does (FUN-87, .docs/templates/servicenow.md). It is
  not shipped until a check against a real instance succeeds. The vendor's server is not reachable from
  the tests, so the test template "stub-servicenow" repeats the shipped
  template's credential mode, OAuth setup and recommendations for a stub
  MCP server, with the stub's address as its instance and issuer.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"

  @operation:getTemplate:200
  Scenario: The template file adds ServiceNow to the catalog
    When "alice" calls GET "/v1/templates/servicenow" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/vendor" is "ServiceNow"
    And the response value "/data/attributes/checkedAt" is "2026-12-03"
    And the response value "/data/attributes/transport" is "streamable_http"
    And the response value "/data/attributes/url/pattern" matches "^https://\{instance\}\.service-now\.com/sncapps/mcp-server/mcp/sn_mcp_server_default$"
    And the response value "/data/attributes/url/variables/0/name" is "instance"
    And the response value "/data/attributes/url/variables/0/label/de" is "Instanzname"
    And the response value "/data/attributes/credentialMode" is "oauth_per_person"
    And the response value "/data/attributes/oauth/authorizationServer/issuer" matches "^https://\{instance\}\.service-now\.com$"
    And the response value "/data/attributes/oauth/clientRegistration" is "pre_registered"
    And the response value "/data/attributes/oauth/scopes" is '["mcp_server"]'
    And the response value "/data/attributes/suggestedPrefix" is "servicenow"
    And the response value "/data/attributes/recommendedPermissions/0/audience" is "everyone"
    And the response value "/data/attributes/recommendedPermissions/0/tools" is '["lookup_incident_records","incident_summarization"]'
    And the response value "/data/attributes/recommendedPermissions/1/audience" is "selected_teams"
    And the response value "/data/attributes/recommendedPermissions/1/tools" is '["lookup_case_records","case_summarization"]'
    And the response value "/data/attributes/recommendedPermissions/1/description/en" matches "personal data"
    And the response value "/data/attributes/description/de" matches "^Der MCP-Server von ServiceNow"

  @operation:createServer:201 @operation:getServerCredentials:200
  Scenario: Registered from the template, the server takes its issuer and scope and waits for a person's sign-in
    Given "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "servicenow" that wants a token and has the tools "lookup_incident_records, incident_summarization"
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "owner": { "type": "user", "id": "{alice}" },
        "template": { "id": "stub-servicenow", "variables": { "port": "{servicenowPort}" } } } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/attributes/name" is "Stub ServiceNow"
    And the response value "/data/attributes/url" is "{servicenow}"
    And the response value "/data/attributes/prefix" is "servicenow"
    And the response value "/data/attributes/credentialMode" is "oauth_per_person"
    And the response value "/data/attributes/status" is "discovery_pending"
    And the response value "/data/attributes/discoveryNextStep" is "connect_account"
    And the response value "/data/attributes/template/id" is "stub-servicenow"
    And the MCP server "servicenow" received 1 request
    And I remember the response value "/data/id" as "server"
    When "alice" calls GET "/v1/servers/{server}/credentials" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/mode" is "oauth_per_person"
    And the response value "/data/attributes/oauth/issuer" is "http://127.0.0.1:{servicenowPort}"
    And the response value "/data/attributes/oauth/scopes" is '["mcp_server"]'
    And the response value "/data/attributes/oauth/clientId" is "null"

  @operation:listRecommendedPermissions:200
  Scenario: The recommendations resolve against the tools of the Quickstart server
    Given "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "servicenow" with the tools "lookup_incident_records, incident_summarization, lookup_case_records"
    And "alice" registered the MCP server "servicenow" from the template "stub-servicenow" as "server"
    When "alice" calls GET "/v1/servers/{server}/recommended-permissions" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists the resources "{server}.incidents, {server}.cases" in this order
    And the response value "/data/0/attributes/audience" is "everyone"
    And the response value "/data/0/attributes/tools/0/exposedName" is "servicenow__lookup_incident_records"
    And the response value "/data/0/attributes/tools/1/exposedName" is "servicenow__incident_summarization"
    And the response value "/data/0/attributes/missingTools" is '[]'
    And the response value "/data/1/attributes/audience" is "selected_teams"
    And the response value "/data/1/attributes/tools/0/exposedName" is "servicenow__lookup_case_records"
    And the response value "/data/1/attributes/missingTools" is '["case_summarization"]'

  Scenario Outline: An instance name that is not one is refused before any request
    Given "alice" calls POST "/v1/gateway" on "mcp-gateway"
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "owner": { "type": "user", "id": "{alice}" },
        "template": { "id": "servicenow", "variables": { "instance": "<instance>" } } } } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response value "/errors/0/source/pointer" is "/data/attributes/template/variables/instance"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.registered" of "acme"

    @operation:createServer:400
    Examples:
      | instance         |
      | evil.example.com |
      | Example          |
      | -example         |
      | example-         |
      | 127.0.0.1:8443   |
