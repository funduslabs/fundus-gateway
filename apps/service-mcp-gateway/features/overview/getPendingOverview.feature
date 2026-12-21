@platform
Feature: Count what waits for the caller's decision
  For the console's "What is waiting for me?": the open approval requests
  of servers and tools for a caller who may approve them, and the
  re-identifications other people requested for a person who may decide
  them. A part the caller may not decide is `null`; who asked is never
  shown.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "mia" is a user of "acme"
    And "mia" holds the permission "mcp-gateway.use"
    And "mia" holds the permission "mcp-gateway.manage_servers"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.reidentify_audit"
    And "carol" holds the permission "mcp-gateway.read_audit"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.reidentify_audit"
    And "dave" holds the permission "mcp-gateway.read_audit"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    And I remember the latest audit record of "acme" as "bobCall"
    And "carol" requested the re-identification "request" of the audit record "bobCall"
    And an MCP server "wiki" with the tools "read_page"
    And "mia" registered the MCP server "wiki" as "wikiServer"
    And an MCP server "notes" with the tools "read_note"
    And "mia" registered the MCP server "notes" as "notesServer"

  @operation:getPendingOverview:200 @operation:listApprovals:200
  Scenario: An approver sees the open approval requests of servers and tools
    # Jira was approved on registration, since alice may approve; wiki and notes wait.
    When "alice" calls GET "/v1/overview/pending" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response value "/data/type" is "pending-overviews"
    And the response value "/data/id" is "{acme}"
    And the response value "/data/attributes/approvals/servers/count" is "2"
    And the response value "/data/attributes/approvals/tools/count" is "0"
    And the response value "/data/attributes/approvals/tools/oldestCreatedAt" is "null"
    And the response value "/data/attributes/reidentifications" is "null"
    And I remember the response value "/data/attributes/approvals/servers/oldestCreatedAt" as "oldest"
    When "alice" calls GET "/v1/approvals?filter[status]=pending&sort=createdAt" on "mcp-gateway"
    Then the response lists 2 resources
    And the response value "/data/0/attributes/createdAt" is "{oldest}"

  @operation:getPendingOverview:200
  Scenario: A decided request no longer waits
    Given "alice" calls GET "/v1/approvals?filter[subject]={wikiServer}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"
    And "alice" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    When "alice" calls GET "/v1/overview/pending" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/approvals/servers/count" is "1"

  @operation:getPendingOverview:200
  Scenario: Another person sees the re-identification they may decide
    When "dave" calls GET "/v1/overview/pending" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/reidentifications/count" is "1"
    And the response value "/data/attributes/approvals" is "null"
    And the response does not contain "{carol}"
    And the response does not contain "{request}"

  @operation:getPendingOverview:200
  Scenario: A request past its deadline no longer waits, even before it is closed
    Given the re-identification "request" of "acme" is past its deadline
    When "dave" calls GET "/v1/overview/pending" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/reidentifications/count" is "0"

  @operation:getPendingOverview:200
  Scenario: The requester's own request does not wait for them
    When "carol" calls GET "/v1/overview/pending" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/reidentifications/count" is "0"
    And the response value "/data/attributes/reidentifications/oldestCreatedAt" is "null"

  Scenario Outline: A caller who may decide nothing is refused
    When "<caller>" calls GET "/v1/overview/pending" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:getPendingOverview:403
    Examples:
      | caller |
      | bob    |
      | mia    |

  @operation:getPendingOverview:200
  Scenario: Another organization's requests do not wait
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "gil" is a user of "globex"
    And "gil" holds the permission "mcp-gateway.use"
    And "gil" holds the permission "mcp-gateway.approve_servers"
    And "gil" holds the permission "mcp-gateway.reidentify_audit"
    And "gil" holds the permission "mcp-gateway.read_audit"
    When "gil" calls GET "/v1/overview/pending" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/approvals/servers/count" is "0"
    And the response value "/data/attributes/reidentifications/count" is "0"

  @operation:getPendingOverview:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/overview/pending" on the gateway
    Then the response status is 401
    And the response matches the documented schema
