Feature: Remove a server
  Removing a server with `If-Match` deletes it with its tools and queues the
  deletion of every relationship of them in SpiceDB, grants and states
  included, with `mcp-gateway.server.removed` in one tenant transaction.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "server"

  @operation:deleteServer:204 @operation:getServer:404 @event:mcp-gateway.server.removed
  Scenario: An administrator removes a server, and nothing of it stays in SpiceDB
    Given "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "tool"
    And the relationship "mcp_gateway/server:{server}#tool_grantee@user:{alice}" exists
    When "alice" calls DELETE "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}"
    Then the response status is 204
    And the response has no body
    And the platform received the event "mcp-gateway.server.removed" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" }, "data": { "serverId": "{server}" } }
      """
    And the outbox of "acme" delivered everything
    And SpiceDB has no relationship "mcp_gateway/server:{server}#tenant@tenant:{acme}"
    And SpiceDB has no relationship "mcp_gateway/server:{server}#tool_grantee@user:{alice}"
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}"
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#server@mcp_gateway/server:{server}"
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response status is 404

  @operation:deleteServer:412
  Scenario: A removal based on an old version is refused
    Given "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "description": "Changed" } } }
      """
    When "alice" calls DELETE "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}"
    Then the response status is 412
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.removed" of "acme"

  @operation:deleteServer:428
  Scenario: A removal without If-Match is refused
    When "alice" calls DELETE "/v1/servers/{server}" on "mcp-gateway"
    Then the response status is 428
    And the response matches the documented schema

  Scenario Outline: A server that does not exist or may not be removed is not found
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.use_kill_switch"
    When "<caller>" calls DELETE "/v1/servers/<id>" on "mcp-gateway" with the header "If-Match" "{serverEtag}"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.removed" of "acme"

    @operation:deleteServer:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7001-8000-000000000000 |
      | bob    | {server}                       |

  @operation:deleteServer:401
  Scenario: Without a product JWT the gateway answers 401
    When I call DELETE "/v1/servers/{server}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
