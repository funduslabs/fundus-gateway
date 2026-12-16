Feature: Approve a re-identification
  A second person with `mcp-gateway.reidentify_audit` and
  `mcp-gateway.read_audit` approves a re-identification with a comment
  (four eyes). The requester cannot approve their own
  request. The approver never sees the identity; the requester can reveal
  it once within the window. `mcp_gateway.reidentification_approved`
  carries ids only.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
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

  @operation:approveReidentification:200 @event:mcp_gateway.reidentification_approved
  Scenario: A second person approves the request
    When "dave" calls POST "/v1/reidentifications/{request}/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "The occasion is documented in the incident ticket." } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/status" is "approved"
    And the response value "/data/attributes/decision/approver/id" is "{dave}"
    And the response value "/data/attributes/decision/outcome" is "approved"
    And the response value "/data/attributes/decision/comment" is "The occasion is documented in the incident ticket."
    And the response does not contain "{bob}"
    And the response has the value "/data/attributes/expiresAt"
    And the platform received the event "mcp_gateway.reidentification_approved" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{dave}" },
        "data": { "reidentificationId": "{request}" } }
      """
    And no event of "acme" in the outbox holds "incident ticket"

  @operation:approveReidentification:409 @operation:getReidentification:200
  Scenario: The requester cannot approve their own request
    When "carol" calls POST "/v1/reidentifications/{request}/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "I am sure." } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "approver_is_requester"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp_gateway.reidentification_approved" of "acme"
    When "carol" calls GET "/v1/reidentifications/{request}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "requested"

  @operation:approveReidentification:409 @operation:getReidentification:200
  @operation:rejectReidentification:200
  Scenario: An approval and a rejection at once decide once
    Given "frank" is a user of "acme"
    And "frank" holds the permission "mcp-gateway.use"
    And "frank" holds the permission "mcp-gateway.reidentify_audit"
    And "frank" holds the permission "mcp-gateway.read_audit"
    When "dave" approves and "frank" rejects the re-identification "request" at once
    Then the concurrent answers are "200,409"
    When "carol" calls GET "/v1/reidentifications/{request}" on "mcp-gateway"
    Then the response value "/data/attributes/decision/outcome" matches "^(approved|rejected)$"

  @operation:approveReidentification:409
  Scenario: A rejected request cannot be approved
    Given "dave" calls POST "/v1/reidentifications/{request}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "No occasion." } }
      """
    When "dave" calls POST "/v1/reidentifications/{request}/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Changed my mind." } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "approval_closed"

  @operation:approveReidentification:409
  Scenario: A request past its 7 days cannot be approved
    Given the re-identification "request" of "acme" is past its deadline
    When "dave" calls POST "/v1/reidentifications/{request}/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Too late." } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" matches "^approval_(expired|closed)$"

  @operation:approveReidentification:409
  Scenario: A request past its 7 days whose person was erased is refused, not failed
    Given the re-identification "request" of "acme" is past its deadline
    And the person behind the pseudonym "bobPseudonym" of "acme" was erased
    When "dave" calls POST "/v1/reidentifications/{request}/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Too late." } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" matches "^(subject_erased|approval_closed)$"

  @operation:approveReidentification:409 @operation:getReidentification:200
  @event:mcp_gateway.reidentification_closed
  Scenario: A request whose person was erased is closed instead
    Given the person behind the pseudonym "bobPseudonym" of "acme" was erased
    When "dave" calls POST "/v1/reidentifications/{request}/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "The occasion is documented." } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "subject_erased"
    And the platform received the event "mcp_gateway.reidentification_closed" with:
      """
      { "actor": { "type": "system", "id": "fundus-mcp-gateway" },
        "data": { "reidentificationId": "{request}", "reason": "subject_erased" } }
      """
    When "dave" calls GET "/v1/reidentifications/{request}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "closed"
    And the response value "/data/attributes/closeReason" is "subject_erased"

  Scenario Outline: An approval without a comment is refused
    When "dave" calls POST "/v1/reidentifications/{request}/approve" on "mcp-gateway" with:
      """
      <body>
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:approveReidentification:400
    Examples:
      | body                         |
      | { "meta": {} }               |
      | { "meta": { "reason": "" } } |

  @operation:approveReidentification:404
  Scenario: A request that does not exist is not found
    When "dave" calls POST "/v1/reidentifications/0193a000-0000-700a-8000-000000000000/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Approved." } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp_gateway.reidentification_approved" of "acme"

  Scenario Outline: A person without both permissions is refused before the request is looked up
    When "<caller>" calls POST "/v1/reidentifications/<id>/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Approved." } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp_gateway.reidentification_approved" of "acme"

    @operation:approveReidentification:403
    Examples:
      | caller | id                             |
      | erin   | {request}                      |
      | alice  | {request}                      |
      | erin   | 0193a000-0000-700a-8000-000000000000 |

  Scenario Outline: A service account is refused as no person before the request is looked up
    Given "auditor" is a service account of "acme"
    And "auditor" holds the permission "mcp-gateway.use"
    And "auditor" holds the permission "mcp-gateway.reidentify_audit"
    And "auditor" holds the permission "mcp-gateway.read_audit"
    When "auditor" calls POST "/v1/reidentifications/<id>/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Approved." } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "person_required"
    And the response matches the documented schema

    @operation:approveReidentification:403
    Examples:
      | id                             |
      | {request}                      |
      | 0193a000-0000-700a-8000-000000000000 |

  @operation:approveReidentification:200
  Scenario: A client acting for the second person approves for him
    When "dave" calls POST "/v1/reidentifications/{request}/approve" on "mcp-gateway" through the application "agent" with:
      """
      { "meta": { "reason": "The occasion is documented in the incident ticket." } }
      """
    Then the response status is 200
    And the response value "/data/attributes/status" is "approved"
    And the response value "/data/attributes/decision/approver/id" is "{dave}"
    And the response does not contain "{bob}"

  @operation:approveReidentification:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/reidentifications/{request}/approve" on the gateway
    Then the response status is 401
    And the response matches the documented schema
