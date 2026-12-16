Feature: Get a permission
  One grant with its strong `ETag`, readable with
  `mcp-gateway.manage_servers`. A grant goes with its server or tool.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "bob" is a user of "acme"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "server"
    And "alice" granted the permission "permission" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } } } }
      """

  @operation:getPermission:200
  Scenario: An administrator reads a grant
    When "alice" calls GET "/v1/permissions/{permission}" on "mcp-gateway"
    Then the response status is 200
    And the response header "ETag" is "{permissionEtag}"
    And the response matches the documented schema
    And the response value "/data/attributes/access" is "tools"
    And the response value "/data/attributes/status" is "active"
    And the response value "/data/attributes/subject/id" is "{bob}"

  @operation:getPermission:404
  Scenario: A grant goes with its server
    Given "alice" calls DELETE "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}"
    When "alice" calls GET "/v1/permissions/{permission}" on "mcp-gateway"
    Then the response status is 404
    And the outbox of "acme" delivered everything
    And SpiceDB has no relationship "mcp_gateway/server:{server}#tool_grantee@user:{bob}"

  @operation:getPermission:200 @operation:getPermission:404
  Scenario: A grant goes with its tool when the server no longer lists it
    Given an MCP server "jira2" with the tools "create"
    And "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "tool"
    And "alice" granted the permission "toolGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    And "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{serverEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "url": "{jira2}" } } }
      """
    When "alice" calls GET "/v1/permissions/{toolGrant}" on "mcp-gateway"
    Then the response status is 404
    When "alice" calls GET "/v1/permissions/{permission}" on "mcp-gateway"
    Then the response status is 200

  Scenario Outline: A grant that does not exist is not found
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.approve_servers"
    When "<caller>" calls GET "/v1/permissions/<id>" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:getPermission:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7004-8000-000000000000 |
      | alice  | not-an-id                      |

  Scenario Outline: A caller without manage_servers is refused before the grant is looked up
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.approve_servers"
    When "<caller>" calls GET "/v1/permissions/<id>" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:getPermission:403
    Examples:
      | caller | id                             |
      | carol  | {permission}                   |
      | carol  | 0193a000-0000-7004-8000-000000000000 |

  @operation:getPermission:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/permissions/{permission}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
