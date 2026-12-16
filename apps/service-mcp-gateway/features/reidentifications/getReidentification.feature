Feature: Get a re-identification
  A person with `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`
  reads one re-identification with its reason, cited records and decision,
  never the identity. Holders of `mcp-gateway.read_audit` alone cannot
  tell whether a pseudonym was re-identified.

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

  @operation:getReidentification:200
  Scenario: The second person reads the request they judge
    When "dave" calls GET "/v1/reidentifications/{request}" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/reason" is "Suspected data exfiltration through the ticket search."
    And the response value "/data/attributes/pseudonym" is "{bobPseudonym}"
    And the response value "/data/relationships/auditRecords/data/0/id" is "{bobCall}"
    And the response has the value "/data/attributes/expiresAt"
    And the response does not contain "{bob}"

  Scenario Outline: A request that does not exist is not found
    When "<caller>" calls GET "/v1/reidentifications/<id>" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:getReidentification:404
    Examples:
      | caller | id                             |
      | dave   | 0193a000-0000-700a-8000-000000000000 |
      | dave   | not-an-id                      |

  Scenario Outline: A person without both permissions is refused before the request is looked up
    When "<caller>" calls GET "/v1/reidentifications/<id>" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:getReidentification:403
    Examples:
      | caller | id                             |
      | erin   | {request}                      |
      | bob    | {request}                      |
      | erin   | 0193a000-0000-700a-8000-000000000000 |
      | bob    | 0193a000-0000-700a-8000-000000000000 |

  @operation:getReidentification:200
  Scenario: An application acting for a person reads what the person may read
    When "dave" calls GET "/v1/reidentifications/{request}" on "mcp-gateway" through the application "agent"
    Then the response status is 200
    And the response value "/data/id" is "{request}"
    And the response does not contain "{bob}"

  @operation:getReidentification:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/reidentifications/{request}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
