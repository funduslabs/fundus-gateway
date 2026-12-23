Feature: Check whether a person may call a tool
  For the console and for "why was this blocked?": the checks of a
  `tools/call` for any user or service account of the
  tenant, fully consistent, with what each part of the decision says.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "server"
    And "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "tool"
    And the outbox of "acme" delivered everything

  @smoke @operation:getToolPermissionCheck:200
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
        "isAllowed": true, "canCall": true, "isGranted": true, "isAvailable": true, "isAdmitted": true },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{tool}" } } } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario: A person without a grant may not
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response status is 200
    And the response body contains:
      """
      { "data": { "attributes": { "isAllowed": false, "canCall": false, "isGranted": false, "isAvailable": true, "isAdmitted": true } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario: In observe mode an ungranted call goes through but is not granted
    Given "alice" switched observe mode of "{server}" "on"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "isAllowed": true, "canCall": false, "isGranted": false } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario: The observe-mode relationship alone does not allow an ungranted call
    Given the relationship "mcp_gateway/server:{server}#observed@mcp_gateway/gateway:{acme}" exists
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "isAllowed": false, "canCall": false, "isGranted": false } } }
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
      { "data": { "attributes": { "isAllowed": false, "canCall": false, "isGranted": true, "isAvailable": false, "isAdmitted": false } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario: A granted service account may not call a stopped tool
    Given "agent" is a service account of "acme"
    And "agent" holds the permission "mcp-gateway.use"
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
      { "data": { "attributes": { "isAllowed": false, "canCall": false, "isGranted": true, "isAvailable": false, "isAdmitted": true } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario: In observe mode a tool that is not approved is admitted to nobody
    Given "alice" switched observe mode of "{server}" "on"
    And SpiceDB lost the relationship "mcp_gateway/tool:{tool}#approved@mcp_gateway/gateway:{acme}"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "isAllowed": false, "canCall": false, "isAvailable": false } } }
      """

  @operation:getToolPermissionCheck:200
  Scenario Outline: A granted person may not call a tool whose link to its server or gateway is lost
    Given "alice" granted the permission "permission" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "<object>": { "data": { "type": "<object>s", "id": "{<object>}" } } } } }
      """
    And SpiceDB lost the relationship "<relationship>"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "isAllowed": false, "canCall": false, "isAvailable": false, "isAdmitted": true } } }
      """

    Examples:
      | object | relationship                                                   |
      | server | mcp_gateway/server:{server}#gateway@mcp_gateway/gateway:{acme} |
      | tool   | mcp_gateway/server:{server}#gateway@mcp_gateway/gateway:{acme} |
      | server | mcp_gateway/tool:{tool}#server@mcp_gateway/server:{server}     |
      | tool   | mcp_gateway/tool:{tool}#server@mcp_gateway/server:{server}     |

  @operation:getToolPermissionCheck:200
  Scenario: A tool linked to two servers needs the grant and the approval of both
    Given an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And the relationship "mcp_gateway/tool:{tool}#server@mcp_gateway/server:{wikiServer}" exists
    And "alice" granted the permission "jiraGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{server}" } } } } }
      """
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "false"
    Given "alice" granted the permission "wikiGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{wikiServer}" } } } } }
      """
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "true"
    Given SpiceDB lost the relationship "mcp_gateway/server:{wikiServer}#approved@mcp_gateway/gateway:{acme}"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "false"
    Given SpiceDB lost the relationship "mcp_gateway/tool:{tool}#server@mcp_gateway/server:{wikiServer}"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "true"

  @operation:getToolPermissionCheck:200
  Scenario: A tool linked to two servers is in observe mode only while both are
    Given an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And the relationship "mcp_gateway/tool:{tool}#server@mcp_gateway/server:{wikiServer}" exists
    And "alice" switched observe mode of "{server}" "on"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "isAllowed": false, "isAvailable": true } } }
      """
    Given "alice" switched observe mode of "{wikiServer}" "on"
    When "alice" calls GET "/v1/tools/{tool}/permission-check?subjectType=user&subjectId={bob}" on "mcp-gateway"
    Then the response value "/data/attributes/isAllowed" is "true"

  Scenario Outline: A malformed question is refused
    When "alice" calls GET "/v1/tools/{tool}/permission-check?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:getToolPermissionCheck:400
    Examples:
      | query                                                   |
      | subjectType=team&subjectId={bob}                        |
      | subjectType=user                                        |

  Scenario Outline: A tool that does not exist is not found
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.approve_servers"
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
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.approve_servers"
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
