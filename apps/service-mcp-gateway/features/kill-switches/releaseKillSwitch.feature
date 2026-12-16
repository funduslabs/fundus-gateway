Feature: Release a kill switch
  Releasing a kill switch with a reason marks it `releasing`, emits
  `mcp-gateway.kill_switch.released` and queues the deletion of its
  relationships in one tenant transaction; it still stops its target until
  SpiceDB confirmed the deletion, then it is `released` and stays listed.
  The answer comes once SpiceDB applied it.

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
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Deletes issues." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """

  @operation:releaseKillSwitch:200 @event:mcp-gateway.kill_switch.released
  Scenario: An administrator releases a tool's kill switch
    When "kim" calls POST "/v1/kill-switches/{killSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Fixed upstream." } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/status" is "released"
    And the response value "/data/attributes/releaseReason" is "Fixed upstream."
    And the response value "/data/attributes/releasedBy/id" is "{kim}"
    And the response value "/data/attributes/reason" is "Deletes issues."
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#blocked@mcp_gateway/gateway:{acme}"
    And the platform received the event "mcp-gateway.kill_switch.released" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{kim}" },
        "data": { "killSwitchId": "{killSwitch}", "scope": "tool", "serverId": "{server}", "toolId": "{tool}" } }
      """

  @operation:releaseKillSwitch:200
  Scenario: An administrator releases a person, also one who left the organization
    Given "kim" triggered the kill switch "personSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Runaway requests.", "person": { "type": "user", "id": "{bob}" } } } }
      """
    And SpiceDB lost the relationship "user:{bob}#tenant@tenant:{acme}"
    When "kim" calls POST "/v1/kill-switches/{personSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Agent reconfigured." } }
      """
    Then the response status is 200
    And the response value "/data/attributes/status" is "released"
    And SpiceDB has no relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}"

  @operation:createKillSwitch:201 @operation:getKillSwitch:200
  Scenario: A released target can be stopped again, and the release stays on record
    Given "kim" calls POST "/v1/kill-switches/{killSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Fixed upstream." } }
      """
    When "kim" triggered the kill switch "again" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Broke again." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    Then SpiceDB has the relationship "mcp_gateway/tool:{tool}#blocked@mcp_gateway/gateway:{acme}"
    When "kim" calls GET "/v1/kill-switches/{killSwitch}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "released"

  @operation:releaseKillSwitch:409 @event:mcp-gateway.kill_switch.released
  Scenario: A released kill switch is not released again
    Given "kim" calls POST "/v1/kill-switches/{killSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Fixed upstream." } }
      """
    When "kim" calls POST "/v1/kill-switches/{killSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Once more." } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "kill_switch_released"
    And the response matches the documented schema
    And the outbox holds 1 event "mcp-gateway.kill_switch.released" of "acme"

  Scenario Outline: A release without a reason is refused
    When "kim" calls POST "/v1/kill-switches/{killSwitch}/release" on "mcp-gateway" with:
      """
      <body>
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema
    And SpiceDB has the relationship "mcp_gateway/tool:{tool}#blocked@mcp_gateway/gateway:{acme}"

    @operation:releaseKillSwitch:400
    Examples:
      | body                         |
      | { "meta": { "reason": " " } } |
      | { "meta": {} }               |
      | {}                           |

  Scenario Outline: A kill switch that does not exist or may not be released is not found
    When "<caller>" calls POST "/v1/kill-switches/<id>/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Why." } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.kill_switch.released" of "acme"

    @operation:releaseKillSwitch:404
    Examples:
      | caller | id                             |
      | kim    | 0193a000-0000-7005-8000-000000000000 |
      | alice  | {killSwitch}                   |

  @operation:createKillSwitch:409 @operation:getKillSwitch:200 @operation:releaseKillSwitch:503
  @event:mcp-gateway.kill_switch.released
  Scenario: A release held up behind a refused change answers 503, still stops, and completes later
    Given "agent" is a service account of "acme"
    And SpiceDB lost the relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}"
    And "alice" calls POST "/v1/permissions" on "mcp-gateway" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "service_account", "id": "{agent}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    And the response status is 503
    When "kim" calls POST "/v1/kill-switches/{killSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Fixed upstream." } }
      """
    Then the response status is 503
    And the response value "/errors/0/code" is "relationships_not_applied"
    And the response matches the documented schema
    When "kim" calls GET "/v1/kill-switches/{killSwitch}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "releasing"
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Again." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "kill_switch_exists"
    When "kim" calls POST "/v1/kill-switches/{killSwitch}/release" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Retry." } }
      """
    Then the response status is 503
    And the outbox holds 1 event "mcp-gateway.kill_switch.released" of "acme"
    Given the relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}" exists
    Then the outbox of "acme" delivered everything
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#blocked@mcp_gateway/gateway:{acme}"
    When "kim" calls GET "/v1/kill-switches/{killSwitch}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "released"
    And the response value "/data/attributes/releaseReason" is "Fixed upstream."

  @operation:releaseKillSwitch:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/kill-switches/{killSwitch}/release" on the gateway
    Then the response status is 401
    And the response matches the documented schema
