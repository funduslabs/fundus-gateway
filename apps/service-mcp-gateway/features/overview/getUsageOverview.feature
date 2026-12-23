@platform
Feature: Count the calls per server and virtual server
  For the console's "Which clients access which systems?": the calls of a
  time range per server and per virtual server, the endpoint an MCP client
  is set up with, with the denied ones and those observe mode let through.
  Never per MCP client, which can name its only user. It
  needs `mcp-gateway.read_audit`; callers are counted, never named.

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
    And "rita" holds the permission "mcp-gateway.manage_servers"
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
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And I remember the response value "/data/id" as "support"
    And the audit log of "acme" holds 3 allowed calls of "carol" to the tool "{jiraSearch}"
    And the audit log of "acme" holds 2 observed calls of "dave" to the tool "{jiraSearch}"
    And the audit log of "acme" holds 1 denied call of "dave" to the tool "{jiraCreateIssue}" for "permission_missing"
    And the audit log of "acme" holds 1 allowed call of "carol" to the tool "{wikiReadPage}"

  @smoke @operation:getUsageOverview:200
  Scenario: An auditor sees the calls per server and virtual server
    When "rita" calls GET "/v1/overview/usage" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response value "/data/type" is "usage-overviews"
    And the response value "/data/id" is "{acme}"
    And the response body contains:
      """
      { "data": { "attributes": {
        "calls": 7, "people": 2, "denied": 1, "observed": 2, "servers": 2, "virtualServers": 1,
        "byServer": [
          { "serverId": "{jiraServer}", "serverName": "The jira server", "calls": 6, "people": 2, "denied": 1, "observed": 2 },
          { "serverId": "{wikiServer}", "serverName": "The wiki server", "calls": 1, "people": 1, "denied": 0, "observed": 0 } ],
        "byVirtualServer": [
          { "virtualServerId": "{support}", "virtualServerName": "The support tools", "calls": 7, "people": 2 } ],
        "hasMoreServers": false, "hasMoreVirtualServers": false } } }
      """
    And the usage overview matches the audit log of "acme"
    And the response does not contain "{carolPseudonym}"
    And the response does not contain "{davePseudonym}"

  @operation:getUsageOverview:200
  Scenario: An auditor who may not read servers or virtual servers sees their ids without names
    When "ada" calls GET "/v1/overview/usage" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/byServer/0/serverName" is "null"
    And the response value "/data/attributes/byVirtualServer/0/virtualServerId" is "{support}"
    And the response value "/data/attributes/byVirtualServer/0/virtualServerName" is "null"
    And the usage overview matches the audit log of "acme"

  @operation:getUsageOverview:200
  Scenario: A call through the call path is counted
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    When "ada" calls GET "/v1/overview/usage" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/calls" is "8"
    And the response value "/data/attributes/people" is "3"
    And the usage overview matches the audit log of "acme"

  @operation:getUsageOverview:200
  Scenario: Only the ten servers and virtual servers with the most calls are listed
    Given the audit log of "acme" holds allowed calls to 11 servers
    When "ada" calls GET "/v1/overview/usage" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/byServer/0/serverId" is "0193a000-0000-7001-8000-000000000011"
    And the response value "/data/attributes/hasMoreServers" is "true"
    And the response value "/data/attributes/hasMoreVirtualServers" is "true"
    And the usage overview matches the audit log of "acme"

  @operation:getUsageOverview:200
  Scenario: Calls before the time range are counted only in a range that holds them
    Given the audit records of "acme" were made 10 days ago
    When "ada" calls GET "/v1/overview/usage" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/calls" is "0"
    And the response value "/data/attributes/byServer" is "[]"
    Given I remember the time 11 days ago as "elevenDaysAgo"
    And I remember the time 9 days ago as "nineDaysAgo"
    When "ada" calls GET "/v1/overview/usage?filter[from]={elevenDaysAgo}&filter[to]={nineDaysAgo}" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/calls" is "7"
    And the response value "/data/attributes/from" is "{elevenDaysAgo}"
    And the usage overview matches the audit log of "acme"

  @operation:getUsageOverview:200
  Scenario: Another organization's calls are not counted
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "gil" is a user of "globex"
    And "gil" holds the permission "mcp-gateway.use"
    And "gil" holds the permission "mcp-gateway.read_audit"
    And "gil" holds the permission "mcp-gateway.manage_servers"
    When "gil" calls GET "/v1/overview/usage" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/calls" is "0"
    And the response value "/data/attributes/byVirtualServer" is "[]"
    And the response does not contain "{support}"

  Scenario Outline: A time range the operation does not count over is refused
    Given I remember the time 40 days ago as "fortyDaysAgo"
    When "ada" calls GET "/v1/overview/usage?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response matches the documented schema

    @operation:getUsageOverview:400
    Examples:
      | query                                                                  |
      | filter[from]={fortyDaysAgo}                                            |
      | filter[from]=2026-01-02T00:00:00Z&filter[to]=2026-01-01T00:00:00Z      |
      | filter[to]=tomorrow                                                    |
      | groupBy=client                                                         |

  @operation:getUsageOverview:403
  Scenario: Without mcp-gateway.read_audit the usage is forbidden
    When "alice" calls GET "/v1/overview/usage" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  @operation:getUsageOverview:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/overview/usage" on the gateway
    Then the response status is 401
    And the response matches the documented schema
