@platform
Feature: Approve an approval
  Registering a server opens an approval request for the server and the
  tools its discovery listed. One approver with
  `mcp_gateway/server#approve` is enough, and it may be the requester: the
  server becomes `approved`, `approved` is written on it and on the tools
  of the request in SpiceDB, and `mcp-gateway.server.approved` says
  whether requester and approver are the same principal.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search, create_issue"
    And "alice" registered the MCP server "jira" as "server"
    And "alice" calls GET "/v1/approvals?filter[subject]={server}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"

  @smoke @operation:approveApproval:200 @operation:getServer:200 @operation:listServerTools:200
  @event:mcp-gateway.server.approved
  Scenario: An approver approves a server, and it and its tools become available
    When "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response has the header "etag"
    And the response matches the documented schema
    And the response value "/data/attributes/status" is "approved"
    And the response value "/data/attributes/decisions/0/approver/id" is "{bob}"
    And the response value "/data/attributes/decisions/0/outcome" is "approved"
    And the response value "/data/attributes/decisions/0/isByRequester" is "false"
    And the response value "/data/attributes/closedBy/id" is "{bob}"
    And the platform received the event "mcp-gateway.server.approved" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{bob}" },
        "data": { "serverId": "{server}", "approvalId": "{approval}", "isSelfApproved": false } }
      """
    And SpiceDB has the relationship "mcp_gateway/server:{server}#approved@mcp_gateway/gateway:{acme}"
    When "bob" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    Then I remember the response value "/data/0/id" as "createIssue"
    And I remember the response value "/data/1/id" as "search"
    And SpiceDB has the relationship "mcp_gateway/tool:{createIssue}#approved@mcp_gateway/gateway:{acme}"
    And SpiceDB has the relationship "mcp_gateway/tool:{search}#approved@mcp_gateway/gateway:{acme}"
    When "bob" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "approved"

  @operation:approveApproval:200
  Scenario: An approver gives a reason with the approval
    When "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Reviewed with the platform team." } }
      """
    Then the response status is 200
    And the response value "/data/attributes/decisions/0/reason" is "Reviewed with the platform team."

  @operation:approveApproval:200 @event:mcp-gateway.server.approved
  Scenario: A principal who registered and may approve approves their own registration later
    Given "alice" holds the permission "mcp-gateway.approve_servers"
    When "alice" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/decisions/0/isByRequester" is "true"
    And the platform received the event "mcp-gateway.server.approved" with:
      """
      { "actor": { "type": "user", "id": "{alice}" }, "data": { "serverId": "{server}", "approvalId": "{approval}", "isSelfApproved": true } }
      """

  @operation:approveApproval:409 @event:mcp-gateway.server.approved
  Scenario: A decided approval cannot be decided again
    Given "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    When "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    Then the response status is 409
    And the response value "/errors/0/code" is "approval_closed"
    And the response matches the documented schema
    And the outbox holds 1 event "mcp-gateway.server.approved" of "acme"

  Scenario Outline: An invalid body is refused
    When "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway" with:
      """
      <body>
      """
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.approved" of "acme"

    @operation:approveApproval:400
    Examples:
      | body                              |
      | { "meta": { "reason": " " } }     |
      | { "meta": { "comment": "Fine" } } |

  @operation:approveApproval:400 @operation:rejectApproval:400
  Scenario: A reason PostgreSQL cannot store is refused
    When "bob" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway" with:
      """
      { "meta": { "reason": "Fine\u0000" } }
      """
    Then the response status is 400
    And the response value "/errors/0/source/pointer" is "/meta/reason"
    When "bob" calls POST "/v1/approvals/{approval}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "No \ud800" } }
      """
    Then the response status is 400
    And the response value "/errors/0/source/pointer" is "/meta/reason"
    And the outbox holds 0 events "mcp-gateway.server.approved" of "acme"
    And the outbox holds 0 events "mcp-gateway.server.rejected" of "acme"

  Scenario Outline: An approval that does not exist or may not be decided is not found
    When "<caller>" calls POST "/v1/approvals/<id>/approve" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.server.approved" of "acme"
    And SpiceDB has no relationship "mcp_gateway/server:{server}#approved@mcp_gateway/gateway:{acme}"

    @operation:approveApproval:404
    Examples:
      | caller | id                             |
      | bob    | 0193a000-0000-7009-8000-000000000000 |
      | bob    | not-an-id                      |
      | alice  | {approval}                     |

  @operation:approveApproval:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/approvals/{approval}/approve" on the gateway
    Then the response status is 401
    And the response matches the documented schema
