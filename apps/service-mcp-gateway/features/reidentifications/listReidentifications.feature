Feature: List the re-identifications
  A person with `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`
  lists the tenant's re-identifications, newest first; for anyone else the
  list is empty.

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
    And "carol" requested the re-identification "first" of the audit record "bobCall"
    And "dave" calls POST "/v1/reidentifications/{first}/reject" on "mcp-gateway" with:
      """
      { "meta": { "reason": "No occasion." } }
      """
    And "dave" requested the re-identification "second" of the audit record "bobCall"

  @operation:listReidentifications:200
  Scenario: The re-identifications are listed newest first
    When "carol" calls GET "/v1/reidentifications" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists the resources "{second},{first}" in this order

  @operation:listReidentifications:200
  Scenario: The list is filtered by status
    When "carol" calls GET "/v1/reidentifications?filter[status]=requested" on "mcp-gateway"
    Then the response lists 1 resource
    And the response lists the resource "{second}"

  Scenario Outline: Without both permissions the list is refused
    When "<caller>" calls GET "/v1/reidentifications" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:listReidentifications:403
    Examples:
      | caller |
      | erin   |
      | alice  |

  @operation:listReidentifications:403
  Scenario: A service account is refused as no person, whatever it holds
    Given "auditor" is a service account of "acme"
    And "auditor" holds the permission "mcp-gateway.use"
    And "auditor" holds the permission "mcp-gateway.reidentify_audit"
    And "auditor" holds the permission "mcp-gateway.read_audit"
    When "auditor" calls GET "/v1/reidentifications" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "person_required"
    And the response matches the documented schema

  @operation:listReidentifications:400
  Scenario: An unknown status is refused
    When "carol" calls GET "/v1/reidentifications?filter[status]=pending" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

  @operation:listReidentifications:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/reidentifications" on the gateway
    Then the response status is 401
    And the response matches the documented schema
