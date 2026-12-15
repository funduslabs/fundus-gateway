Feature: Re-identifications close when their time has passed
  A request nobody decided within 7 days closes as `expired`, an approval
  the requester did not reveal within the window as `not_revealed`, each
  with `mcp_gateway.reidentification_closed` from the gateway itself. After a database restore the operator records, every
  request from before it closes as `restored`. The sweeper does it in the
  background, reading only the deadlines of every tenant.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp_gateway.use"
    And "alice" holds the permission "mcp_gateway.manage_servers"
    And "alice" holds the permission "mcp_gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp_gateway.use"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp_gateway.use"
    And "carol" holds the permission "mcp_gateway.reidentify_audit"
    And "carol" holds the permission "mcp_gateway.read_audit"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp_gateway.use"
    And "dave" holds the permission "mcp_gateway.reidentify_audit"
    And "dave" holds the permission "mcp_gateway.read_audit"
    And "erin" is a user of "acme"
    And "erin" holds the permission "mcp_gateway.use"
    And "erin" holds the permission "mcp_gateway.read_audit"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": {
        "name": "Support desk", "slug": "support", "tools": [ { "toolId": "{jiraSearch}" } ] } } }
      """
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{"query": "q3 numbers"}'
    And the audit record of "acme" names "bob" by a pseudonym I remember as "bobPseudonym"
    And I remember the latest audit record of "acme" as "bobCall"
    And "carol" requested the re-identification "request" of the audit record "bobCall"

  @operation:approveReidentification:409 @event:mcp_gateway.reidentification_closed
  Scenario: A request nobody decided expires
    When the re-identification "request" of "acme" is past its deadline
    Then the re-identification "request" of "acme" is closed as "expired"
    And the platform received the event "mcp_gateway.reidentification_closed" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "system", "id": "fundus-mcp-gateway" },
        "data": { "reidentificationId": "{request}", "reason": "expired" } }
      """
    When "dave" calls POST "/v1/reidentifications/{request}/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Too late." } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "approval_closed"

  @operation:revealReidentification:409 @event:mcp_gateway.reidentification_closed
  Scenario: An approval nobody revealed closes
    Given "dave" approved the re-identification "request"
    When the re-identification "request" of "acme" is past its deadline
    Then the re-identification "request" of "acme" is closed as "not_revealed"
    And the platform received the event "mcp_gateway.reidentification_closed" with:
      """
      { "data": { "reidentificationId": "{request}", "reason": "not_revealed" } }
      """
    When "carol" calls POST "/v1/reidentifications/{request}/reveal" on "mcp-gateway"
    Then the response status is 409
    And the response value "/errors/0/code" is "reidentification_not_approved"
    And the response does not contain "{bob}"

  @operation:revealReidentification:409 @event:mcp_gateway.reidentification_closed
  Scenario: After a recorded restore, earlier requests close and reveal nothing
    Given "dave" approved the re-identification "request"
    When a second gateway recording a database restore now
    Then the re-identification "request" of "acme" is closed as "restored"
    And the platform received the event "mcp_gateway.reidentification_closed" with:
      """
      { "data": { "reidentificationId": "{request}", "reason": "restored" } }
      """
    When "carol" calls POST "/v1/reidentifications/{request}/reveal" on "mcp-gateway"
    Then the response status is 409
    And the response does not contain "{bob}"

  Scenario: The sweeper reads deadlines across tenants and nothing else
    Then in a sweeper transaction the application role reads every tenant's deadlines and nothing else
