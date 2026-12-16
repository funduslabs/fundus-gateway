Feature: List the kill switches
  The tenant's kill switches, active and past, with who triggered and
  released them, when and why; newest first. Readable with
  `mcp-gateway.use_kill_switch` only (.docs/api.md rule 4).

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
    And "kim" triggered the kill switch "toolSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Deletes issues." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    And "kim" triggered the kill switch "personSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Runaway requests.", "person": { "type": "user", "id": "{bob}" } } } }
      """
    And "kim" calls POST "/v1/kill-switches/{toolSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Fixed upstream." } }
      """

  @operation:listKillSwitches:200
  Scenario: An administrator sees active and past kill switches with who, when and why
    When "kim" calls GET "/v1/kill-switches" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists the resources "{personSwitch}, {toolSwitch}" in this order
    And the response value "/data/0/attributes/status" is "active"
    And the response value "/data/0/attributes/person/id" is "{bob}"
    And the response value "/data/0/attributes/reason" is "Runaway requests."
    And the response value "/data/0/attributes/triggeredBy/id" is "{kim}"
    And the response value "/data/1/attributes/status" is "released"
    And the response value "/data/1/attributes/releaseReason" is "Fixed upstream."
    And the response value "/data/1/attributes/releasedBy/id" is "{kim}"

  Scenario Outline: Kill switches are filtered and sorted
    When "kim" calls GET "/v1/kill-switches?<query>" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "<listed>" in this order

    @operation:listKillSwitches:200
    Examples:
      | query                                  | listed                       |
      | filter[status]=active,releasing        | {personSwitch}               |
      | filter[status]=released                | {toolSwitch}                 |
      | filter[scope]=tool,server              | {toolSwitch}                 |
      | filter[server]={server}                | {toolSwitch}                 |
      | filter[tool]={tool}                    | {toolSwitch}                 |
      | filter[person]={bob}                   | {personSwitch}               |
      | sort=triggeredAt                       | {toolSwitch}, {personSwitch} |
      | sort=-triggeredAt&page[size]=1         | {personSwitch}               |

  @operation:listKillSwitches:403
  Scenario: Without mcp-gateway.use_kill_switch the list is refused
    When "alice" calls GET "/v1/kill-switches" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  Scenario Outline: A filter with an unknown value is refused
    When "kim" calls GET "/v1/kill-switches?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:listKillSwitches:400
    Examples:
      | query                 |
      | filter[status]=paused |
      | filter[scope]=prompt  |
      | sort=reason           |

  @operation:listKillSwitches:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/kill-switches" on the gateway
    Then the response status is 401
    And the response matches the documented schema
