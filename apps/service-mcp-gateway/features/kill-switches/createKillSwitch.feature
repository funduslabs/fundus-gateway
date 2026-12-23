Feature: Trigger a kill switch
  A holder of `mcp-gateway.use_kill_switch` stops a server, a tool or a
  person with a reason. In one tenant transaction the kill switch,
  `mcp-gateway.kill_switch.triggered` and its `blocked` relationships are
  stored; the answer comes once SpiceDB applied them, so the next request
  is refused on every instance.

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

  @smoke @operation:createKillSwitch:201 @event:mcp-gateway.kill_switch.triggered
  Scenario: An administrator stops a tool for everyone
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches",
        "attributes": { "scope": "tool", "reason": "It deletes issues it should only read." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response has the header "ETag"
    And the response value "/data/attributes/scope" is "tool"
    And the response value "/data/attributes/status" is "active"
    And the response value "/data/attributes/reason" is "It deletes issues it should only read."
    And the response value "/data/attributes/triggeredBy/id" is "{kim}"
    And the response value "/data/attributes/person" is "null"
    And the response value "/data/attributes/releasedAt" is "null"
    And the response value "/data/relationships/server/data/id" is "{server}"
    And the response value "/data/relationships/tool/data/id" is "{tool}"
    And I remember the response value "/data/id" as "killSwitch"
    And SpiceDB has the relationship "mcp_gateway/tool:{tool}#blocked@mcp_gateway/gateway:{acme}"
    And the platform received the event "mcp-gateway.kill_switch.triggered" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{kim}" },
        "data": { "killSwitchId": "{killSwitch}", "scope": "tool", "serverId": "{server}", "toolId": "{tool}" } }
      """

  @operation:createKillSwitch:201 @event:mcp-gateway.kill_switch.triggered
  Scenario: An administrator stops a server for everyone
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches",
        "attributes": { "scope": "server", "reason": "The vendor reported a breach." },
        "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/relationships/tool/data" is "null"
    And I remember the response value "/data/id" as "killSwitch"
    And SpiceDB has the relationship "mcp_gateway/server:{server}#blocked@mcp_gateway/gateway:{acme}"
    And the platform received the event "mcp-gateway.kill_switch.triggered" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{kim}" },
        "data": { "killSwitchId": "{killSwitch}", "scope": "server", "serverId": "{server}" } }
      """

  Scenario Outline: An administrator stops a person, and the event does not name them
    Given "agent" is a service account of "acme"
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches",
        "attributes": { "scope": "person", "reason": "Runaway requests.", "person": { "type": "<type>", "id": "{<person>}" } } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/attributes/person/id" is "{<person>}"
    And the response value "/data/relationships/server/data" is "null"
    And I remember the response value "/data/id" as "killSwitch"
    And SpiceDB has the relationship "mcp_gateway/gateway:{acme}#blocked@<type>:{<person>}"
    And the platform received the event "mcp-gateway.kill_switch.triggered" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{kim}" },
        "data": { "killSwitchId": "{killSwitch}", "scope": "person" } }
      """

    @operation:createKillSwitch:201 @event:mcp-gateway.kill_switch.triggered
    Examples:
      | type            | person |
      | user            | bob    |
      | service_account | agent  |

  @operation:createKillSwitch:201
  Scenario: A tool and its server are stopped by kill switches of their own
    Given "kim" triggered the kill switch "toolSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "First." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "server", "reason": "Second." },
        "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } } } }
      """
    Then the response status is 201

  Scenario Outline: A malformed kill switch is refused
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": <attributes>, "relationships": <relationships> } }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.kill_switch.triggered" of "acme"

    @operation:createKillSwitch:400
    Examples:
      | attributes                                                                       | relationships                                                                                                             |
      | { "scope": "server", "reason": "Why." }                                          | { "tool": { "data": { "type": "tools", "id": "{tool}" } } }                                                               |
      | { "scope": "tool", "reason": "Why." }                                            | {}                                                                                                                        |
      | { "scope": "tool", "reason": "Why." }                                            | { "server": { "data": { "type": "servers", "id": "{server}" } }, "tool": { "data": { "type": "tools", "id": "{tool}" } } } |
      | { "scope": "person", "reason": "Why." }                                          | {}                                                                                                                        |
      | { "scope": "person", "reason": "Why.", "person": { "type": "user", "id": "{bob}" } } | { "server": { "data": { "type": "servers", "id": "{server}" } } }                                                     |
      | { "scope": "person", "reason": "Why.", "person": { "type": "team", "id": "{bob}" } } | {}                                                                                                                    |
      | { "scope": "server", "reason": "   " }                                           | { "server": { "data": { "type": "servers", "id": "{server}" } } }                                                         |
      | { "scope": "server" }                                                            | { "server": { "data": { "type": "servers", "id": "{server}" } } }                                                         |
      | { "scope": "prompt", "reason": "Why." }                                          | {}                                                                                                                        |

  Scenario Outline: A target that does not exist or may not be stopped by the caller is not found
    When "<caller>" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "<scope>", "reason": "Why."<person> }<relationships> } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.kill_switch.triggered" of "acme"

    @operation:createKillSwitch:404
    Examples:
      | caller | scope  | person                                         | relationships                                                                         |
      | kim    | server |                                                | , "relationships": { "server": { "data": { "type": "servers", "id": "0193a000-0000-7001-8000-000000000000" } } } |
      | kim    | tool   |                                                | , "relationships": { "tool": { "data": { "type": "tools", "id": "0193a000-0000-7003-8000-000000000000" } } }     |
      | alice  | server |                                                | , "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } }                       |
      | alice  | tool   |                                                | , "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } }                             |
      | alice  | person | , "person": { "type": "user", "id": "{bob}" }  |                                                                                       |

  @operation:createKillSwitch:409 @event:mcp-gateway.kill_switch.triggered
  Scenario: A target stopped already is refused
    Given "kim" triggered the kill switch "first" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "First.", "person": { "type": "user", "id": "{bob}" } } } }
      """
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Again.", "person": { "type": "user", "id": "{bob}" } } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "kill_switch_exists"
    And the response matches the documented schema
    And the outbox holds 1 event "mcp-gateway.kill_switch.triggered" of "acme"

  @operation:createKillSwitch:404 @operation:createKillSwitch:409
  Scenario: A person cannot be stopped before the tenant's gateway is provisioned
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "erin" is a user of "globex"
    And "erin" holds the permission "mcp-gateway.use"
    And "erin" holds the permission "mcp-gateway.use_kill_switch"
    And "frank" is a user of "globex"
    And "frank" holds the permission "mcp-gateway.use"
    When "frank" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Why.", "person": { "type": "user", "id": "{erin}" } } } }
      """
    Then the response status is 404
    When "erin" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Why.", "person": { "type": "user", "id": "{frank}" } } } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "gateway_not_provisioned"
    And the response matches the documented schema

  Scenario Outline: A person outside the organization is refused
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "erin" is a user of "globex"
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Why.", "person": { "type": "<type>", "id": "<id>" } } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "subject_not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.kill_switch.triggered" of "acme"

    @operation:createKillSwitch:422
    Examples:
      | type            | id                                   |
      | user            | {erin}                               |
      | user            | 0193a000-0000-7000-8000-000000000001 |
      | service_account | 0193a000-0000-7000-8000-000000000002 |

  @operation:createKillSwitch:503 @operation:listKillSwitches:200
  Scenario: A kill switch SpiceDB refuses is stored, answered with 503 and applied later
    Given SpiceDB lost the relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}"
    When "kim" calls POST "/v1/kill-switches" on "mcp-gateway" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Why." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    Then the response status is 503
    And the response value "/errors/0/code" is "relationships_not_applied"
    And the response matches the documented schema
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#blocked@mcp_gateway/gateway:{acme}"
    When "kim" calls GET "/v1/kill-switches?filter[tool]={tool}&filter[status]=active" on "mcp-gateway"
    Then the response lists 1 resource
    Given the relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}" exists
    Then the outbox of "acme" delivered everything
    And SpiceDB has the relationship "mcp_gateway/tool:{tool}#blocked@mcp_gateway/gateway:{acme}"

  @operation:createKillSwitch:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/kill-switches" on the gateway
    Then the response status is 401
    And the response matches the documented schema
