@platform
Feature: Get an approval
  One approval request with what it approves: the server's URL and
  credential mode and the tools its discovery listed, and a warning when
  one credential serves every user. Readable with
  `mcp-gateway.manage_servers` or `mcp-gateway.approve_servers`.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search, create_issue"
    And "alice" registered the MCP server "jira" as "server"
    And "alice" calls GET "/v1/approvals?filter[subject]={server}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"

  @operation:getApproval:200
  Scenario: The registering administrator reads the approval request of a new server
    When "alice" calls GET "/v1/approvals/{approval}" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response has the header "etag"
    And the response matches the documented schema
    And the response value "/data/type" is "approvals"
    And the response value "/data/relationships/subject/data/type" is "servers"
    And the response value "/data/relationships/subject/data/id" is "{server}"
    And the response value "/data/attributes/status" is "pending"
    And the response value "/data/attributes/requester/id" is "{alice}"
    And the response value "/data/attributes/reason" is "The server was registered."
    And the response value "/data/attributes/policy/requiredApprovals" is "1"
    And the response value "/data/attributes/policy/separation" is "none"
    And the response value "/data/attributes/snapshot/url" is "{jira}"
    And the response value "/data/attributes/snapshot/credentialMode" is "none"
    And the response value "/data/attributes/snapshot/tools/0/exposedName" is "jira__create_issue"
    And the response value "/data/attributes/snapshot/tools/1/exposedName" is "jira__search"
    And the response has no value "/data/attributes/warnings/0"
    And the response value "/data/attributes/closedAt" is "null"

  @operation:getApproval:200
  Scenario: A server with one credential for every user carries a warning
    Given "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "Shared Jira", "url": "{jira}", "prefix": "shared",
        "owner": { "type": "user", "id": "{alice}" }, "credentialMode": "secret_reference" } } }
      """
    And I remember the response value "/data/id" as "shared"
    And "alice" calls GET "/v1/approvals?filter[subject]={shared}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "sharedApproval"
    When "alice" calls GET "/v1/approvals/{sharedApproval}" on "mcp-gateway"
    Then the response value "/data/attributes/warnings/0" is "shared_credential"

  @operation:getApproval:200
  Scenario: An approver reads it as well
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "bob" calls GET "/v1/approvals/{approval}" on "mcp-gateway"
    Then the response status is 200

  Scenario Outline: An approval that does not exist is not found
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.use_kill_switch"
    When "<caller>" calls GET "/v1/approvals/<id>" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:getApproval:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7009-8000-000000000000 |
      | alice  | {server}                       |

  Scenario Outline: A caller without manage_servers or approve_servers is refused before the approval is looked up
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.use_kill_switch"
    When "<caller>" calls GET "/v1/approvals/<id>" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:getApproval:403
    Examples:
      | caller | id                             |
      | carol  | {approval}                     |
      | carol  | 0193a000-0000-7009-8000-000000000000 |

  @operation:getApproval:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/approvals/{approval}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
