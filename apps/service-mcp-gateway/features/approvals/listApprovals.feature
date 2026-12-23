@platform
Feature: List the approvals
  The tenant's approval requests, newest first, filtered by status, subject
  type and subject. Readable with `mcp-gateway.manage_servers` or
  `mcp-gateway.approve_servers`; without one the list is empty.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/approvals?filter[subject]={jiraServer}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraApproval"
    And "alice" calls GET "/v1/approvals?filter[subject]={wikiServer}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiApproval"

  @smoke @operation:listApprovals:200
  Scenario: An approver lists the open approvals, newest first
    Given "bob" calls POST "/v1/approvals/{jiraApproval}/approve" on "mcp-gateway"
    When "bob" calls GET "/v1/approvals" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response lists the resources "{wikiApproval}, {jiraApproval}" in this order
    When "bob" calls GET "/v1/approvals?filter[status]=pending&filter[subjectType]=servers" on "mcp-gateway"
    Then the response lists 1 resource
    And the response lists the resource "{wikiApproval}"
    When "bob" calls GET "/v1/approvals?filter[status]=approved,rejected" on "mcp-gateway"
    Then the response lists the resources "{jiraApproval}" in this order
    When "bob" calls GET "/v1/approvals?sort=createdAt&page[size]=1" on "mcp-gateway"
    Then the response lists the resources "{jiraApproval}" in this order

  @operation:listApprovals:403
  Scenario: A principal without a console permission for approvals is refused
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.use_kill_switch"
    When "carol" calls GET "/v1/approvals" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  Scenario Outline: An unknown filter value is refused
    When "bob" calls GET "/v1/approvals?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:listApprovals:400
    Examples:
      | query                  |
      | filter[status]=open    |
      | filter[subjectType]=x  |
      | sort=reason            |

  @operation:listApprovals:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/approvals" on the gateway
    Then the response status is 401
    And the response matches the documented schema
