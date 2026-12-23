Feature: Register a remote MCP server from a catalog template
  A template gives the URL, filled with the tenant-specific variables the
  administrator enters, and the credential mode, and suggests the name,
  description and prefix. The registration then follows the
  normal flow: discovery, events and approval.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "tracker" with the tools "search, get_issue, create_issue"

  @smoke @operation:createServer:201 @operation:getServer:200 @event:mcp-gateway.server.registered
  Scenario: An administrator registers a server from a template
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "owner": { "type": "user", "id": "{alice}" },
        "template": { "id": "stub-tracker", "variables": { "port": "{trackerPort}" } } } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/attributes/name" is "Stub Tracker"
    And the response value "/data/attributes/description" is "Issues of the stub tracker."
    And the response value "/data/attributes/url" is "{tracker}"
    And the response value "/data/attributes/prefix" is "tracker"
    And the response value "/data/attributes/credentialMode" is "none"
    And the response value "/data/attributes/status" is "pending_approval"
    And the response value "/data/attributes/template/id" is "stub-tracker"
    And the response value "/data/attributes/template/version" is "3"
    And I remember the response value "/data/id" as "server"
    And the platform received the event "mcp-gateway.server.registered" with:
      """
      { "tenantId": "{acme}", "data": { "serverId": "{server}" } }
      """
    And the MCP server "tracker" received 1 request
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response value "/data/attributes/template/id" is "stub-tracker"

  @operation:createServer:201
  Scenario: The administrator's name, description and prefix win over the template's
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Tracker of team A", "description": "Only team A", "prefix": "tracker-a",
        "owner": { "type": "team", "id": "0193a000-0000-7000-8000-000000000011" },
        "template": { "id": "stub-tracker", "variables": { "port": "{trackerPort}" } } } } }
      """
    Then the response status is 201
    And the response value "/data/attributes/name" is "Tracker of team A"
    And the response value "/data/attributes/description" is "Only team A"
    And the response value "/data/attributes/prefix" is "tracker-a"

  @operation:createServer:201
  Scenario: A template whose server wants a person's sign-in waits for its discovery
    Given an MCP server "sso" that wants a token and has the tools "read"
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "owner": { "type": "user", "id": "{alice}" },
        "template": { "id": "stub-sso", "variables": { "port": "{ssoPort}" } } } } }
      """
    Then the response status is 201
    And the response value "/data/attributes/credentialMode" is "oauth_per_person"
    And the response value "/data/attributes/status" is "discovery_pending"
    And the response value "/data/attributes/discoveryNextStep" is "connect_account"

  Scenario Outline: A registration that does not fit its template is refused
    When "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "owner": { "type": "user", "id": "{alice}" }, <attributes> } } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response value "/errors/0/source/pointer" is "<pointer>"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.registered" of "acme"
    And the MCP server "tracker" received 0 requests

    @operation:createServer:400
    Examples:
      | attributes                                                                                           | pointer                                         |
      | "template": { "id": "stub-unknown", "variables": { "port": "{trackerPort}" } }                       | /data/attributes/template/id                    |
      | "template": { "id": "stub-tracker" }                                                                 | /data/attributes/template/variables/port        |
      | "template": { "id": "stub-tracker", "variables": { "port": "80/admin" } }                            | /data/attributes/template/variables/port        |
      | "template": { "id": "stub-tracker", "variables": { "port": "abc" } }                                 | /data/attributes/template/variables/port        |
      | "template": { "id": "stub-tracker", "variables": { "port": "{trackerPort}", "host": "evil.example" } } | /data/attributes/template/variables/host        |
      | "url": "{tracker}", "template": { "id": "stub-tracker", "variables": { "port": "{trackerPort}" } }   | /data/attributes/url                            |
      | "credentialMode": "none", "template": { "id": "stub-tracker", "variables": { "port": "{trackerPort}" } } | /data/attributes/credentialMode             |
      | "name": "Tracker", "url": "{tracker}", "credentialMode": "none"                                      | /data/attributes/prefix                         |
