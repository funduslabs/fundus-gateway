Feature: Get a server
  One server with its strong `ETag`, which a change of it must send back
  as `If-Match`. A caller without a console permission is refused with
  `403` before the server is looked up, and a server that is missing or of
  another tenant is `404`, so nothing about it is revealed.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "server"

  @operation:getServer:200
  Scenario: An administrator reads a server
    When "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response header "etag" is "{serverEtag}"
    And the response matches the documented schema
    And the response value "/data/id" is "{server}"
    And the response value "/data/attributes/url" is "{jira}"
    And the response value "/data/attributes/credentialMode" is "none"

  @operation:getServer:200
  Scenario: Whoever may stop servers reads them too
    Given "kim" is a user of "acme"
    And "kim" holds the permission "mcp-gateway.use"
    And "kim" holds the permission "mcp-gateway.use_kill_switch"
    When "kim" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response status is 200

  Scenario Outline: A server that does not exist is not found
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    When "<caller>" calls GET "/v1/servers/<id>" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:getServer:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7001-8000-000000000000 |
      | alice  | not-a-server-id                |

  Scenario Outline: A caller without a console permission is refused before the server is looked up
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    When "<caller>" calls GET "/v1/servers/<id>" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:getServer:403
    Examples:
      | caller | id                             |
      | dave   | {server}                       |
      | dave   | 0193a000-0000-7001-8000-000000000000 |

  @operation:getServer:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/servers/{server}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
