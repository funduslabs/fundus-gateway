Feature: Authorisation in the call path
  Default-deny: every `tools/call` is checked in SpiceDB through the
  platform's authorisation API, and `tools/list` is filtered the same way,
  so what a person may not use they do not see. A call costs
  one evaluation (`gateway#admitted`, `tool#admit`, `tool#call`) before it
  is forwarded and one check of `tool#admit` before its outcome is passed
  on, a list one evaluation for all its tools, and nothing is cached, so a
  revoked grant denies the next call. A refusal says which permission is missing and
  where to look next.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search, create_issue"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools?sort=name" on "mcp-gateway"
    And I remember the response value "/data/1/id" as "jiraSearch"
    And the outbox of "acme" delivered everything

  @smoke @operation:callMcp:200
  Scenario: A person without a grant sees no tool and is told what to do next
    When "carol" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the response status is 200
    And the response value "/result/tools" is "[]"
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/error/code" is "-31001"
    And the response value "/error/data/reason" is "permission_missing"
    And the response value "/error/data/permission" is "mcp_gateway/tool#call"
    And the response value "/error/data/url" matches "^http://[^/]+/mcp-gateway/catalog$"
    And the response value "/error/message" matches "^Calling the tool jira__search needs the permission mcp_gateway/tool#call; ask an administrator of the MCP gateway to grant it to you\. The catalog shows the tools you can use: http://"
    And the MCP server "jira" received no call

  @smoke @operation:callMcp:200
  Scenario: A team grant reaches the team's members and nobody else
    Given the team "platform" of "acme"
    And "bob" is a member of the team "platform"
    And "alice" granted the permission "teamGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "team", "id": "{platform}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    When "bob" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the MCP result lists the tools "jira__create_issue, jira__search"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    When "carol" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the response value "/result/tools" is "[]"
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31001"

  @smoke @operation:callMcp:200 @operation:deletePermission:204
  Scenario: A revoked grant denies the next call without delay
    Given "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    And the event stream's last message has the value "complete" at "/result/resultType"
    When "alice" calls DELETE "/v1/permissions/{bobSearch}" on "mcp-gateway" with the header "If-Match" "{bobSearchEtag}"
    Then the response status is 204
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31001"
    And the response value "/error/data/reason" is "permission_missing"
    When "bob" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the response value "/result/tools" is "[]"

  @operation:callMcp:200
  Scenario: Nothing goes through while the product is not enabled for the organization
    Given "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And the product is not enabled any more for the organization "acme"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the MCP server "jira" received no call
    Given the product is enabled again for the organization "acme"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"

  @smoke @operation:callMcp:200
  Scenario: A service account with a grant calls the tool like a person
    Given "reportBot" is a service account of "acme"
    And "reportBot" holds the permission "mcp-gateway.use"
    And "alice" granted the permission "botSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "service_account", "id": "{reportBot}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything
    When "reportBot" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the MCP result lists the tools "jira__search"
    When "reportBot" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"

  @operation:callMcp:200
  Scenario: A server in observe mode lets a call without a grant through
    Given "alice" switched observe mode of "{jiraServer}" "on"
    When "carol" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the MCP result lists the tools "jira__create_issue, jira__search"
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"

  @operation:callMcp:200
  Scenario: A call is one evaluation before the forward and one check after it
    Given "alice" granted the permission "bobJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And I note the authorisation requests the gateway sent for "tools/call"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the gateway sent 2 authorisation requests for "tools/call" since

  @operation:callMcp:200
  Scenario: A list with many tools is one bulk evaluation
    Given an MCP server "docs" with the tools "t01, t02, t03, t04, t05, t06, t07, t08, t09, t10, t11, t12, t13, t14, t15, t16, t17, t18, t19, t20, t21, t22, t23, t24, t25, t26, t27, t28, t29, t30, t31, t32, t33, t34, t35, t36, t37, t38, t39, t40"
    And "alice" registered the MCP server "docs" as "docsServer"
    And "alice" created the virtual server "docs" with every tool of "{docsServer}"
    And "alice" granted the permission "bobDocs" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{docsServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And I note the authorisation requests the gateway sent for "tools/list"
    When "bob" sends the MCP request "tools/list" to "/v1/mcp/docs" on "mcp-gateway"
    Then the response status is 200
    And the response value "/result/tools/0/name" is "docs__t01"
    And the response value "/result/tools/39/name" is "docs__t40"
    And the response has no value "/result/tools/40"
    And the gateway sent 1 authorisation request for "tools/list" since

  Scenario Outline: A stopped person learns nothing of the virtual server's tools
    Given "alice" granted the permission "bobJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And the relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}" exists
    When "bob" calls the MCP tool "<tool>" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    And the MCP server "jira" received no call

    @operation:callMcp:200
    Examples:
      | tool          |
      | jira__search  |
      | jira__missing |

  @operation:callMcp:200
  Scenario: A stopped person cannot tell a tool of a blocked server from an unknown one
    Given "alice" calls PATCH "/v1/servers/{jiraServer}" on "mcp-gateway" with the header "If-Match" "{jiraServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{jiraServer}", "attributes": { "status": "blocked" } } }
      """
    And the relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}" exists
    And I note the authorisation requests the gateway sent for "tools/call"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the gateway sent 2 authorisation requests for "tools/call" since
    Given I note the authorisation requests the gateway sent for "tools/call"
    When "bob" calls the MCP tool "jira__missing" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the gateway sent 2 authorisation requests for "tools/call" since

  @operation:callMcp:200
  Scenario: A stopped person's list with a foreign cursor is refused as stopped
    Given the relationship "mcp_gateway/gateway:{acme}#blocked@user:{bob}" exists
    When "bob" sends the MCP request "tools/list" with the cursor "not-ours" to "/v1/mcp/support" on "mcp-gateway"
    Then the response value "/error/code" is "-31003"

  @operation:callMcp:200
  Scenario: A person without mcp-gateway.use gets no list
    Given "dave" is a user of "acme"
    When "dave" sends the MCP request "tools/list" to "/v1/mcp/support" on the gateway directly
    Then the response status is 200
    And the response value "/error/code" is "-31001"
    And the response value "/error/data/permission" is "mcp-gateway.use"
    And the response has no value "/result"
