@platform
Feature: Count what was blocked
  For the console's "What was blocked?": the denied calls of a time range,
  in total and per reason, server and tool, from the pseudonymised audit
  records. It needs `mcp-gateway.read_audit`; callers are counted, never
  named, and names of servers and tools are shown only to callers who may
  read servers.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "ada" is a user of "acme"
    And "ada" holds the permission "mcp-gateway.use"
    And "ada" holds the permission "mcp-gateway.read_audit"
    And "rita" is a user of "acme"
    And "rita" holds the permission "mcp-gateway.use"
    And "rita" holds the permission "mcp-gateway.read_audit"
    And "rita" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search, create_issue"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools?sort=name" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraCreateIssue"
    And I remember the response value "/data/1/id" as "jiraSearch"
    And an MCP server "wiki" with the tools "read_page"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiReadPage"
    And the audit log of "acme" holds 3 denied calls of "carol" to the tool "{jiraSearch}" for "permission_missing"
    And the audit log of "acme" holds 1 denied call of "dave" to the tool "{jiraSearch}" for "stopped"
    And the audit log of "acme" holds 2 denied calls of "dave" to the tool "{jiraCreateIssue}" for "awaiting_approval"
    And the audit log of "acme" holds 1 denied call of "carol" to the tool "{wikiReadPage}" for "permission_missing"
    And the audit log of "acme" holds the record "unknownTool" with:
      """
      { "decision": "denied", "reason": "invalid_request", "outcome": "denied", "serverId": null, "itemId": null }
      """
    And the audit log of "acme" holds 2 observed calls of "erin" to the tool "{jiraSearch}"
    And the audit log of "acme" holds 1 allowed call of "erin" to the tool "{wikiReadPage}"

  @operation:getDenialsOverview:200
  Scenario: An auditor sees the denied calls per reason, server and tool
    When "rita" calls GET "/v1/overview/denials" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response value "/data/type" is "denials-overviews"
    And the response value "/data/id" is "{acme}"
    And the response value "/data/attributes/calls" is "8"
    And the response value "/data/attributes/people" is "3"
    And the response value "/data/attributes/tools" is "3"
    And the response value "/data/attributes/servers" is "2"
    And the response body contains:
      """
      { "data": { "attributes": {
        "byReason": [
          { "reason": "permission_missing", "calls": 4, "people": 1 },
          { "reason": "awaiting_approval", "calls": 2, "people": 1 },
          { "reason": "invalid_request", "calls": 1, "people": 1 },
          { "reason": "stopped", "calls": 1, "people": 1 } ],
        "byServer": [
          { "serverId": "{jiraServer}", "serverName": "The jira server", "calls": 6, "people": 2 },
          { "serverId": "{wikiServer}", "serverName": "The wiki server", "calls": 1, "people": 1 } ],
        "byTool": [
          { "toolId": "{jiraSearch}", "toolName": "search", "serverId": "{jiraServer}", "calls": 4, "people": 2 },
          { "toolId": "{jiraCreateIssue}", "toolName": "create_issue", "calls": 2, "people": 1 },
          { "toolId": "{wikiReadPage}", "toolName": "read_page", "serverName": "The wiki server", "calls": 1 } ],
        "hasMoreServers": false, "hasMoreTools": false } } }
      """
    And the denials overview matches the audit log of "acme"
    And the response does not contain "{carolPseudonym}"
    And the response does not contain "{davePseudonym}"

  @operation:getDenialsOverview:200
  Scenario: An auditor who may not read servers sees their ids without names
    When "ada" calls GET "/v1/overview/denials" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/byServer/0/serverId" is "{jiraServer}"
    And the response value "/data/attributes/byServer/0/serverName" is "null"
    And the response value "/data/attributes/byTool/0/toolName" is "null"
    And the response value "/data/attributes/byTool/0/serverName" is "null"
    And the denials overview matches the audit log of "acme"

  @operation:getDenialsOverview:200
  Scenario: A denial through the call path is counted
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And the outbox of "acme" delivered everything
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    When "rita" calls GET "/v1/overview/denials" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/calls" is "9"
    And the response value "/data/attributes/people" is "4"
    And the denials overview matches the audit log of "acme"

  @operation:getDenialsOverview:200
  Scenario: Only the ten servers and tools with the most denials are listed
    Given the audit log of "acme" holds denied calls to 12 servers
    When "ada" calls GET "/v1/overview/denials" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/byServer/0/serverId" is "0193a000-0000-7001-8000-000000000012"
    And the response value "/data/attributes/byServer/0/calls" is "12"
    And the response value "/data/attributes/hasMoreServers" is "true"
    And the response value "/data/attributes/hasMoreTools" is "true"
    And the denials overview matches the audit log of "acme"

  @operation:getDenialsOverview:200
  Scenario: The range includes a call at its start and excludes one at its end
    Given the audit log of "acme" holds the record "atStart" with:
      """
      { "startedAt": "2026-06-01T10:00:00.000Z", "decision": "denied", "reason": "stopped", "outcome": "denied" }
      """
    And the audit log of "acme" holds the record "atEnd" with:
      """
      { "startedAt": "2026-06-08T10:00:00.000Z", "decision": "denied", "reason": "stopped", "outcome": "denied" }
      """
    When "ada" calls GET "/v1/overview/denials?filter[from]=2026-06-01T10:00:00.000Z&filter[to]=2026-06-08T10:00:00.000Z" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/calls" is "1"
    And the response value "/data/attributes/from" is "2026-06-01T10:00:00.000Z"
    And the response value "/data/attributes/to" is "2026-06-08T10:00:00.000Z"
    And the denials overview matches the audit log of "acme"

  @operation:getDenialsOverview:200
  Scenario: Calls before the time range are not counted
    Given the audit records of "acme" were made 10 days ago
    When "ada" calls GET "/v1/overview/denials" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/calls" is "0"
    And the response value "/data/attributes/byReason" is "[]"
    And the response value "/data/attributes/byServer" is "[]"
    And the response value "/data/attributes/byTool" is "[]"

  @operation:getDenialsOverview:200
  Scenario: Another organization's denials are not counted
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "gil" is a user of "globex"
    And "gil" holds the permission "mcp-gateway.use"
    And "gil" holds the permission "mcp-gateway.read_audit"
    And "gil" holds the permission "mcp-gateway.manage_servers"
    When "gil" calls GET "/v1/overview/denials" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/calls" is "0"
    And the response value "/data/attributes/byServer" is "[]"
    And the response does not contain "{jiraServer}"

  Scenario Outline: A time range the operation does not count over is refused
    Given I remember the time 100 days ago as "hundredDaysAgo"
    And I remember the time 1 days ago as "yesterday"
    When "ada" calls GET "/v1/overview/denials?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response matches the documented schema

    @operation:getDenialsOverview:400
    Examples:
      | query                                                                  |
      | filter[from]={hundredDaysAgo}                                          |
      | filter[from]={yesterday}&filter[to]={hundredDaysAgo}                   |
      | filter[from]=yesterday                                                 |
      | filter[from]=2026-01-01T00:00:00.0001Z&filter[to]=2026-01-02T00:00:00Z |
      | filter[client]=claude                                                  |

  @operation:getDenialsOverview:403
  Scenario: Without mcp-gateway.read_audit the denials are forbidden
    When "alice" calls GET "/v1/overview/denials" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  @operation:getDenialsOverview:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/overview/denials" on the gateway
    Then the response status is 401
    And the response matches the documented schema
