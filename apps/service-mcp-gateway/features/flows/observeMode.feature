Feature: Observe mode records would-be denials without enforcing them
  "Observe before enforcing": an approver switches a server to observe
  mode, and its tools are callable without a grant. Every such call is
  recorded in the audit log as `observed`, so a security team sees what
  enforcement would block before anybody is blocked. Like every call, it
  is no event and writes no row to the outbox. Switching back to enforcing denies the
  same call on the next request, even before SpiceDB applied the change,
  because the call path asks PostgreSQL too. Approval and every kill
  switch stay enforced in both modes.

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
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search, create_issue"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools?sort=name" on "mcp-gateway"
    And I remember the response value "/data/1/id" as "jiraSearch"
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything

  @smoke @operation:callMcp:200
  Scenario: In observe mode a call without a grant goes through and is recorded as a would-be denial
    Given "alice" switched observe mode of "{jiraServer}" "on"
    And I mark the end of the outbox of "acme"
    When "carol" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the MCP result lists the tools "jira__create_issue, jira__search"
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the MCP server "jira" has received a call
    And the audit record of "acme" names "carol" by a pseudonym I remember as "carolPseudonym"
    And the audit record of "acme" has:
      """
      { "state": "final", "itemId": "{jiraSearch}", "decision": "observed", "reason": "permission_missing",
        "permission": "mcp_gateway/tool#call", "outcome": "succeeded" }
      """
    And the outbox of "acme" holds no row after the mark
    And the audit records of "acme" never name "carol"

  @operation:callMcp:200
  Scenario: A granted call in observe mode is allowed, not flagged
    Given "alice" switched observe mode of "{jiraServer}" "on"
    And I mark the end of the outbox of "acme"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the audit record of "acme" has:
      """
      { "state": "final", "itemId": "{jiraSearch}", "decision": "allowed", "reason": "granted", "outcome": "succeeded" }
      """
    And the outbox of "acme" holds no row after the mark

  @operation:callMcp:200 @operation:getServer:200 @operation:updateServer:200
  Scenario: Switching to enforcing denies the same call on the next request
    Given "alice" switched observe mode of "{jiraServer}" "on"
    And "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    And the event stream's last message has the value "complete" at "/result/resultType"
    When "alice" switched observe mode of "{jiraServer}" "off"
    And I mark the end of the outbox of "acme"
    And "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31001"
    And the response value "/error/data/reason" is "permission_missing"
    And the latest audit record of "acme" has:
      """
      { "state": "final", "itemId": "{jiraSearch}", "decision": "denied", "reason": "permission_missing",
        "permission": "mcp_gateway/tool#call", "outcome": "denied" }
      """
    And the outbox of "acme" holds no row after the mark
    When "carol" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the response value "/result/tools" is "[]"
    When "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"

  @operation:callMcp:200 @operation:getToolPermissionCheck:200 @operation:listCatalogVirtualServers:200
  Scenario: Enforcing takes effect before SpiceDB has dropped observe mode
    Given "alice" switched observe mode of "{jiraServer}" "on"
    And "alice" switched observe mode of "{jiraServer}" "off"
    And the relationship "mcp_gateway/server:{jiraServer}#observed@mcp_gateway/gateway:{acme}" exists
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31001"
    And the response value "/error/data/reason" is "permission_missing"
    And the MCP server "jira" received no call
    When "carol" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the response value "/result/tools" is "[]"
    When "alice" calls GET "/v1/tools/{jiraSearch}/permission-check?subjectType=user&subjectId={carol}" on "mcp-gateway"
    Then the response body contains:
      """
      { "data": { "attributes": { "isAllowed": false, "canCall": false } } }
      """
    When "carol" calls GET "/v1/catalog/virtual-servers?filter[isUsable]=true" on "mcp-gateway"
    Then the response lists 0 resources

  Scenario Outline: A stopped tool is refused in both modes
    Given "alice" switched observe mode of "{jiraServer}" "<mode>"
    And "kim" triggered the kill switch "searchSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "tool", "reason": "Leaks tickets." },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And I mark the end of the outbox of "acme"
    When "<person>" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    And the MCP server "jira" received no call
    And the audit record of "acme" has:
      """
      { "state": "final", "decision": "denied", "reason": "stopped", "outcome": "denied" }
      """
    And the outbox of "acme" holds no row after the mark

    @operation:callMcp:200
    Examples:
      | mode | person |
      | on   | carol  |
      | on   | bob    |
      | off  | bob    |

  Scenario Outline: A stopped person is refused in both modes
    Given "alice" switched observe mode of "{jiraServer}" "<mode>"
    And "kim" triggered the kill switch "personSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "person", "reason": "Runaway requests.",
        "person": { "type": "user", "id": "{<person>}" } } } }
      """
    When "<person>" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    And the MCP server "jira" received no call
    And the audit record of "acme" has:
      """
      { "state": "final", "decision": "denied", "reason": "stopped",
        "permission": "mcp_gateway/gateway#admitted", "outcome": "denied" }
      """
    When "<person>" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the response value "/error/code" is "-31003"

    @operation:callMcp:200
    Examples:
      | mode | person |
      | on   | carol  |
      | on   | bob    |
      | off  | bob    |

  @operation:callMcp:200
  Scenario: A stopped server is refused in observe mode
    Given "alice" switched observe mode of "{jiraServer}" "on"
    And "kim" triggered the kill switch "jiraSwitch" with:
      """
      { "data": { "type": "kill-switches", "attributes": { "scope": "server", "reason": "Incident." },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    When "carol" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/code" is "-31003"
    And the response value "/error/data/reason" is "stopped"
    When "carol" sends the MCP request "tools/list" to "/v1/mcp/support" on "mcp-gateway"
    Then the response value "/result/tools" is "[]"
