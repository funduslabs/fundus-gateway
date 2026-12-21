@platform
Feature: Delete a virtual server
  Deleting a virtual server with `If-Match` removes it and its selection of
  tools with `mcp-gateway.virtual_server.deleted` in one tenant
  transaction. The servers and their tools stay.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support",
        "tools": [ { "toolId": "{jiraSearch}" } ] } } }
      """
    And I remember the response value "/data/id" as "virtualServer"
    And I remember the response header "etag" as "virtualServerEtag"

  @operation:createVirtualServer:201 @operation:deleteVirtualServer:204 @operation:getVirtualServer:404
  @operation:listServerTools:200 @event:mcp-gateway.virtual_server.deleted
  Scenario: An administrator deletes a virtual server, and its servers stay
    When "alice" calls DELETE "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}"
    Then the response status is 204
    And the response has no body
    And the platform received the event "mcp-gateway.virtual_server.deleted" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" }, "data": { "virtualServerId": "{virtualServer}" } }
      """
    When "alice" calls GET "/v1/virtual-servers/{virtualServer}" on "mcp-gateway"
    Then the response status is 404
    When "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    Then the response lists the resource "{jiraSearch}"
    When "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support again", "slug": "support" } } }
      """
    Then the response status is 201

  @operation:deleteVirtualServer:412
  Scenario: A deletion based on an old version is refused
    Given "alice" calls PATCH "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}" and:
      """
      { "data": { "type": "virtual-servers", "id": "{virtualServer}", "attributes": { "description": "Changed" } } }
      """
    When "alice" calls DELETE "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}"
    Then the response status is 412
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.virtual_server.deleted" of "acme"

  @operation:deleteVirtualServer:400
  Scenario: A deletion with an empty If-Match is refused
    When "alice" calls DELETE "/v1/virtual-servers/{virtualServer}" on "mcp-gateway" with the header "If-Match" ""
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.virtual_server.deleted" of "acme"

  @operation:deleteVirtualServer:428
  Scenario: A deletion without If-Match is refused
    When "alice" calls DELETE "/v1/virtual-servers/{virtualServer}" on "mcp-gateway"
    Then the response status is 428
    And the response matches the documented schema

  Scenario Outline: A virtual server that does not exist or may not be deleted is not found
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "<caller>" calls DELETE "/v1/virtual-servers/<id>" on "mcp-gateway" with the header "If-Match" "{virtualServerEtag}"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.virtual_server.deleted" of "acme"

    @operation:deleteVirtualServer:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7002-8000-000000000000 |
      | bob    | {virtualServer}                |

  @operation:deleteVirtualServer:401
  Scenario: Without a product JWT the gateway answers 401
    When I call DELETE "/v1/virtual-servers/{virtualServer}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
