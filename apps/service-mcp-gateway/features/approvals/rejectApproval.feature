@platform
Feature: Reject an approval
  An approver with `mcp_gateway/server#approve` rejects a server's approval
  request with a reason: the server becomes `rejected`, nothing of it is
  written as approved, and `mcp-gateway.server.rejected` is emitted. A new
  URL asks for approval again.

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
    And "alice" registered the MCP server "jira" as "server"
    And "alice" calls GET "/v1/approvals?filter[subject]={server}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"

  @operation:approveApproval:409 @operation:getServer:200 @operation:rejectApproval:200
  @event:mcp-gateway.server.rejected
  Scenario: An approver rejects a server with a reason
    When "bob" calls POST "/v1/approvals/{approval}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Sends data outside the EU." } }
      """
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/status" is "rejected"
    And the response value "/data/attributes/decisions/0/outcome" is "rejected"
    And the response value "/data/attributes/decisions/0/reason" is "Sends data outside the EU."
    And the platform received the event "mcp-gateway.server.rejected" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{bob}" }, "data": { "serverId": "{server}", "approvalId": "{approval}" } }
      """
    And SpiceDB has no relationship "mcp_gateway/server:{server}#approved@mcp_gateway/gateway:{acme}"
    When "bob" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "rejected"
    When "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    Then the response status is 409
    And the response value "/errors/0/code" is "approval_closed"

  @operation:listApprovals:200 @operation:updateServer:200
  Scenario: A rejected server asks for approval again at a new URL
    Given "bob" calls POST "/v1/approvals/{approval}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Wrong endpoint." } }
      """
    And "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    And I remember the response header "etag" as "rejectedEtag"
    And an MCP server "jira2" with the tools "search"
    When "alice" calls PATCH "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{rejectedEtag}" and:
      """
      { "data": { "type": "servers", "id": "{server}", "attributes": { "url": "{jira2}" } } }
      """
    Then the response value "/data/attributes/status" is "pending_approval"
    When "alice" calls GET "/v1/approvals?filter[subject]={server}&filter[status]=pending" on "mcp-gateway"
    Then the response lists 1 resource
    And the response value "/data/0/attributes/snapshot/url" is "{jira2}"

  Scenario Outline: A rejection without a reason is refused
    When "bob" calls POST "/v1/approvals/{approval}/reject" on "mcp-gateway" with:
      """
      <body>
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.rejected" of "acme"

    @operation:rejectApproval:400
    Examples:
      | body                          |
      | { "meta": {} }                |
      | { "meta": { "reason": "" } }  |

  @operation:rejectApproval:400
  Scenario: A rejection without a body is refused
    When "bob" calls POST "/v1/approvals/{approval}/reject" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"

  @operation:getApproval:200 @operation:rejectApproval:404
  Scenario: A withdrawn approval cannot be rejected
    Given "alice" calls GET "/v1/servers/{server}" on "mcp-gateway"
    And I remember the response header "etag" as "etag"
    And "alice" calls DELETE "/v1/servers/{server}" on "mcp-gateway" with the header "If-Match" "{etag}"
    When "bob" calls POST "/v1/approvals/{approval}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Too late." } }
      """
    Then the response status is 404
    When "bob" calls GET "/v1/approvals/{approval}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "withdrawn"
    And the response value "/data/attributes/withdrawalReason" is "The server was removed."
    And the response value "/data/attributes/closedBy/id" is "{alice}"

  Scenario Outline: An approval that does not exist or may not be decided is not found
    When "<caller>" calls POST "/v1/approvals/<id>/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "No." } }
      """
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.rejected" of "acme"

    @operation:rejectApproval:404
    Examples:
      | caller | id                             |
      | bob    | 0193a000-0000-7009-8000-000000000000 |
      | alice  | {approval}                     |

  @operation:rejectApproval:409
  Scenario: A decided approval cannot be rejected
    Given "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    When "bob" calls POST "/v1/approvals/{approval}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Changed my mind." } }
      """
    Then the response status is 409
    And the response value "/errors/0/code" is "approval_closed"
    And the response matches the documented schema

  @operation:rejectApproval:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/approvals/{approval}/reject" on the gateway
    Then the response status is 401
    And the response matches the documented schema
