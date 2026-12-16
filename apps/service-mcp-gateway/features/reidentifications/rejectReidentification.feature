Feature: Reject a re-identification
  A second person with `mcp-gateway.reidentify_audit` and
  `mcp-gateway.read_audit` rejects a re-identification with a comment. A rejection is final; nobody sees the identity.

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
    And "carol" holds the permission "mcp-gateway.reidentify_audit"
    And "carol" holds the permission "mcp-gateway.read_audit"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.reidentify_audit"
    And "dave" holds the permission "mcp-gateway.read_audit"
    And "erin" is a user of "acme"
    And "erin" holds the permission "mcp-gateway.use"
    And "erin" holds the permission "mcp-gateway.read_audit"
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

  @operation:rejectReidentification:200 @operation:revealReidentification:409
  @event:mcp-gateway.reidentification.rejected
  Scenario: A second person rejects the request
    When "dave" calls POST "/v1/reidentifications/{request}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "The occasion does not justify it." } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/status" is "rejected"
    And the response value "/data/attributes/decision/outcome" is "rejected"
    And the response value "/data/attributes/decision/comment" is "The occasion does not justify it."
    And the response value "/data/attributes/expiresAt" is "null"
    And the platform received the event "mcp-gateway.reidentification.rejected" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{dave}" },
        "data": { "reidentificationId": "{request}" } }
      """
    And no event of "acme" in the outbox holds "does not justify"
    When "carol" calls POST "/v1/reidentifications/{request}/reveal" on "mcp-gateway"
    Then the response status is 409
    And the response value "/errors/0/code" is "reidentification_not_approved"

  @operation:rejectReidentification:409
  Scenario: The requester cannot reject their own request
    When "carol" calls POST "/v1/reidentifications/{request}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Withdrawn." } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "approver_is_requester"
    And the response matches the documented schema

  @operation:rejectReidentification:400
  Scenario: A rejection without a comment is refused
    When "dave" calls POST "/v1/reidentifications/{request}/reject" on "mcp-gateway" with:
      """
      { "meta": {} }
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

  Scenario Outline: Reading the audit log alone is not enough to reject, and is refused before the request is looked up
    When "erin" calls POST "/v1/reidentifications/<id>/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "No." } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:rejectReidentification:403
    Examples:
      | id                             |
      | {request}                      |
      | 0193a000-0000-700a-8000-000000000000 |

  @operation:rejectReidentification:404
  Scenario: A request that does not exist is not found
    When "dave" calls POST "/v1/reidentifications/0193a000-0000-700a-8000-000000000000/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "No." } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

  Scenario Outline: A service account is refused as no person before the request is looked up
    Given "auditor" is a service account of "acme"
    And "auditor" holds the permission "mcp-gateway.use"
    And "auditor" holds the permission "mcp-gateway.reidentify_audit"
    And "auditor" holds the permission "mcp-gateway.read_audit"
    When "auditor" calls POST "/v1/reidentifications/<id>/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "No." } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "person_required"
    And the response matches the documented schema

    @operation:rejectReidentification:403
    Examples:
      | id                             |
      | {request}                      |
      | 0193a000-0000-700a-8000-000000000000 |

  @operation:rejectReidentification:200
  Scenario: A client acting for the second person rejects for him
    When "dave" calls POST "/v1/reidentifications/{request}/reject" on "mcp-gateway" through the application "agent" with:
      """
      { "meta": { "reason": "The occasion does not justify it." } }
      """
    Then the response status is 200
    And the response value "/data/attributes/status" is "rejected"
    And the response value "/data/attributes/decision/outcome" is "rejected"

  @operation:rejectReidentification:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/reidentifications/{request}/reject" on the gateway
    Then the response status is 401
    And the response matches the documented schema
