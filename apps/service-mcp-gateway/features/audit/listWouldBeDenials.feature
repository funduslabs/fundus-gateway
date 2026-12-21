@platform
Feature: Count what enforcement would have blocked
  For the console's "what would enforcement block?": the tool calls that
  observe mode let through without `mcp_gateway/tool#call`, counted per
  tool or per server over a time range, with the distinct callers. Read
  from the pseudonymised audit records, so it needs
  `mcp-gateway.read_audit`, and callers are counted, never named.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "ada" is a user of "acme"
    And "ada" holds the permission "mcp-gateway.use"
    And "ada" holds the permission "mcp-gateway.read_audit"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search, create_issue"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools?sort=name" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraCreateIssue"
    And I remember the response value "/data/1/id" as "jiraSearch"
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And the audit log of "acme" holds 2 observed calls of "carol" to the tool "{jiraSearch}"
    And the audit log of "acme" holds 1 observed call of "dave" to the tool "{jiraSearch}"
    And the audit log of "acme" holds 1 observed call of "dave" to the tool "{jiraCreateIssue}"
    And the audit log of "acme" holds 1 allowed call of "bob" to the tool "{jiraSearch}"

  @operation:listWouldBeDenials:200
  Scenario: An auditor sees the would-be denials per tool, most calls first
    When "ada" calls GET "/v1/would-be-denials" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response lists 2 resources
    And the response value "/data/0/type" is "would-be-denials"
    And the response value "/data/0/id" is "{jiraSearch}"
    And the response value "/data/0/attributes/calls" is "3"
    And the response value "/data/0/attributes/people" is "2"
    And the response value "/data/0/attributes/toolName" is "search"
    And the response value "/data/0/relationships/server/data/id" is "{jiraServer}"
    And the response value "/data/0/relationships/tool/data/id" is "{jiraSearch}"
    And the response value "/data/1/id" is "{jiraCreateIssue}"
    And the response value "/data/1/attributes/calls" is "1"
    And the response value "/data/1/attributes/people" is "1"
    And the response value "/meta/groupBy" is "tool"
    And the response value "/meta/calls" is "4"
    And the response value "/meta/people" is "2"
    And the response value "/meta/tools" is "2"
    And the response value "/meta/servers" is "1"
    And the response value "/meta/hasMoreGroups" is "false"
    And the response does not contain "{carol}"
    And the response does not contain "{dave}"
    And the response does not contain "{carolPseudonym}"

  @operation:listWouldBeDenials:200
  Scenario: The would-be denials are read page by page, with the totals on every page
    When "ada" calls GET "/v1/would-be-denials?page[size]=1" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists the resources "{jiraSearch}" in this order
    And the response value "/meta/calls" is "4"
    And I remember the response value "/links/next" as "next"
    When "ada" follows the link "{next}" on "mcp-gateway"
    Then the response lists the resources "{jiraCreateIssue}" in this order
    And the response value "/meta/calls" is "4"

  @operation:listWouldBeDenials:200
  Scenario: An auditor sees the would-be denials per server
    When "ada" calls GET "/v1/would-be-denials?groupBy=server&filter[server]={jiraServer}" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists 1 resource
    And the response value "/data/0/id" is "{jiraServer}"
    And the response value "/data/0/attributes/calls" is "4"
    And the response value "/data/0/attributes/people" is "2"
    And the response value "/data/0/attributes/toolName" is "null"
    And the response value "/data/0/relationships/tool/data" is "null"
    And the response value "/meta/groupBy" is "server"

  @operation:listWouldBeDenials:200
  Scenario: A call recorded through the call path in observe mode is counted
    Given "erin" is a user of "acme"
    And "erin" holds the permission "mcp-gateway.use"
    And "alice" switched observe mode of "{jiraServer}" "on"
    And "erin" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    And the event stream's last message has the value "complete" at "/result/resultType"
    When "ada" calls GET "/v1/would-be-denials" on "mcp-gateway"
    Then the response value "/data/0/id" is "{jiraSearch}"
    And the response value "/data/0/attributes/calls" is "4"
    And the response value "/data/0/attributes/people" is "3"
    And the response value "/meta/calls" is "5"
    And the response value "/meta/people" is "3"

  @operation:listWouldBeDenials:200
  Scenario: The range includes a call at its start and excludes one at its end
    Given the audit log of "acme" holds 1 observed call of "frank" to the tool "{jiraCreateIssue}" at "2026-06-01T10:00:00.000Z"
    And the audit log of "acme" holds 2 observed calls of "frank" to the tool "{jiraCreateIssue}" at "2026-06-08T10:00:00.000Z"
    When "ada" calls GET "/v1/would-be-denials?filter[from]=2026-06-01T10:00:00.000Z&filter[to]=2026-06-08T10:00:00.000Z" on "mcp-gateway"
    Then the response status is 200
    And the response value "/meta/calls" is "1"
    When "ada" calls GET "/v1/would-be-denials?filter[from]=2026-06-01T10:00:00.001Z&filter[to]=2026-06-08T10:00:00.001Z" on "mcp-gateway"
    Then the response value "/meta/calls" is "2"
    And the response value "/data/0/attributes/firstCalledAt" is "2026-06-08T10:00:00.000Z"

  @operation:listWouldBeDenials:200
  Scenario: Another server has no would-be denials
    When "ada" calls GET "/v1/would-be-denials?filter[server]=0193a000-0000-7001-8000-0000000000ff" on "mcp-gateway"
    Then the response status is 200
    And the response lists 0 resources
    And the response value "/meta/calls" is "0"

  @operation:listWouldBeDenials:200
  Scenario: Calls before the time range are not counted
    Given the audit records of "acme" were made 10 days ago
    When "ada" calls GET "/v1/would-be-denials" on "mcp-gateway"
    Then the response status is 200
    And the response lists 0 resources
    And the response value "/meta/calls" is "0"
    Given I remember the time 11 days ago as "elevenDaysAgo"
    And I remember the time 9 days ago as "nineDaysAgo"
    When "ada" calls GET "/v1/would-be-denials?filter[from]={elevenDaysAgo}&filter[to]={nineDaysAgo}" on "mcp-gateway"
    Then the response status is 200
    And the response value "/meta/calls" is "4"
    And the response value "/meta/from" is "{elevenDaysAgo}"

  @operation:listWouldBeDenials:200
  Scenario: Another organization's would-be denials are not counted
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "gil" is a user of "globex"
    And "gil" holds the permission "mcp-gateway.use"
    And "gil" holds the permission "mcp-gateway.read_audit"
    When "gil" calls GET "/v1/would-be-denials" on "mcp-gateway"
    Then the response status is 200
    And the response lists 0 resources
    And the response value "/meta/calls" is "0"

  Scenario Outline: A time range the operation does not count over is refused
    Given I remember the time 100 days ago as "hundredDaysAgo"
    And I remember the time 1 days ago as "yesterday"
    When "ada" calls GET "/v1/would-be-denials?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response matches the documented schema

    @operation:listWouldBeDenials:400
    Examples:
      | query                                                   |
      | filter[from]={hundredDaysAgo}                           |
      | filter[from]={yesterday}&filter[to]={hundredDaysAgo}    |
      | filter[from]=yesterday                                  |
      | filter[from]=2026-01-01T00:00:00.0001Z&filter[to]=2026-01-02T00:00:00Z |
      | filter[from]=2026-01-01T00:00:00Z&filter[to]=2026-01-02T00:00:00.0001Z |
      | filter[from]=9999-12-31T00:00:00Z&filter[to]=9999-12-31T23:59:59-01:00 |
      | groupBy=team                                            |

  @operation:listWouldBeDenials:403
  Scenario: Without mcp-gateway.read_audit the would-be denials are forbidden
    When "alice" calls GET "/v1/would-be-denials" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  @operation:listWouldBeDenials:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/would-be-denials" on the gateway
    Then the response status is 401
    And the response matches the documented schema
