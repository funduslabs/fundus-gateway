Feature: Check whether a person may call a tool
  For the console and for "why was this blocked?": the checks of a
  `tools/call` for any user or service account of the
  tenant, fully consistent, with what each part of the decision says.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp_gateway.use"
    And "alice" holds the permission "mcp_gateway.manage_servers"
    And "alice" holds the permission "mcp_gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp_gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "server"
    And "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "tool"
    And the outbox of "acme" delivered everything

  @operation:getToolPermissionCheck:200
  Scenario: A granted person may call the tool
    Given "alice" granted the permission "permission" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } } } }
      """
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response body contains:
      """
      { "data": { "type": "tool-permission-checks", "attributes": {
        "subject": { "type": "user", "id": "{bob}" },
        "allowed": true, "call": true, "granted": true, "available": true, "admitted": true },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario: A person without a grant may not
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response status is 200
    And the response body contains:
      """
      { "data": { "attributes": { "allowed": false, "call": false, "granted": false, "available": true, "admitted": true } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario: In observe mode an ungranted call goes through but is not granted
    Given "alice" switched observe mode of "{server}" "on"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "allowed": true, "call": false, "granted": false } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario: The observe-mode relationship alone does not allow an ungranted call
    Given the relationship "mcp_gateway/server:{server}#observed@mcp_gateway/gateway:{acme}" exists
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "allowed": false, "call": false, "granted": false } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario: A stopped person may not call a granted tool
    Given "alice" granted the permission "permission" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    And the relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}" exists
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "allowed": false, "call": false, "granted": true, "available": false, "admitted": false } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario: A granted service account may not call a stopped tool
    Given "agent" is a service account of "acme"
    And "agent" holds the permission "mcp_gateway.use"
    And "alice" granted the permission "permission" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "service_account", "id": "{agent}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """
    And the relationship "mcp_gateway/tool:{tool}#blocked@mcp_gateway/gateway:{acme}" exists
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=service_account&subjectId={agent}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "allowed": false, "call": false, "granted": true, "available": false, "admitted": true } } }
      """

  Scenario Outline: A malformed question is refused
    When "alice" calls GET "/v1/tools/{tool}/permission-check?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:getToolPermissionCheck:400
    Examples:
      | query                                                   |
      | subjectType=team&subjectId={bob}                        |
      | subjectType=service_account&subjectId={bob}             |
      | subjectType=user                                        |

  Scenario Outline: A tool that does not exist is not found
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp_gateway.use"
    And "carol" holds the permission "mcp_gateway.approve_servers"
    When "<caller>" calls GET "/v1/tools/<id>/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:getToolPermissionCheck:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7003-8000-000000000000 |

  Scenario Outline: A caller without manage_servers is refused before the tool is looked up
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp_gateway.use"
    And "carol" holds the permission "mcp_gateway.approve_servers"
    When "<caller>" calls GET "/v1/tools/<id>/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:getToolPermissionCheck:403
    Examples:
      | caller | id                             |
      | carol  | {tool}                         |
      | carol  | 0193a000-0000-7003-8000-000000000000 |

  @operation:getToolPermissionCheck:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
