Feature: Get a kill switch
  One kill switch with its strong `ETag`: what it stops, who triggered it,
  when and why. Readable with `mcp-gateway.use_kill_switch` only.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "kim" is a user of "acme"
    And "kim" holds the permission "mcp-gateway.use"
    And "kim" holds the permission "mcp-gateway.use_kill_switch"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "server"
    And "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "tool"
    And the outbox of "acme" delivered everything
    And "kim" triggered the kill switch "killSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "server", "reason": "The vendor reported a breach." },
        "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } } } }
      """

  @operation:getKillSwitch:200
  Scenario: An administrator reads a kill switch
    When "kim" calls GET "/v1/kill-switches/{killSwitch}" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response has the header "ETag"
    And the response value "/data/id" is "{killSwitch}"
    And the response value "/data/attributes/scope" is "server"
    And the response value "/data/attributes/reason" is "The vendor reported a breach."
    And the response value "/data/relationships/server/data/id" is "{server}"

  Scenario Outline: A kill switch that does not exist is not found
    When "<caller>" calls GET "/v1/kill-switches/<id>" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:getKillSwitch:404
    Examples:
      | caller | id                             |
      | kim    | 0193a000-0000-7005-8000-000000000000 |
      | kim    | not-a-kill-switch              |

  Scenario Outline: A caller without use_kill_switch is refused before the kill switch is looked up
    When "<caller>" calls GET "/v1/kill-switches/<id>" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:getKillSwitch:403
    Examples:
      | caller | id                             |
      | alice  | {killSwitch}                   |
      | alice  | 0193a000-0000-7005-8000-000000000000 |

  @operation:getKillSwitch:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/kill-switches/{killSwitch}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
