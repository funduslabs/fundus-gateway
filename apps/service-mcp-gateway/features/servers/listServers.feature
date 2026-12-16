Feature: List the servers
  Holders of a console permission read the tenant's servers: approving and
  stopping need the target (.docs/api.md rule 4). `mcp-gateway.use` alone
  reveals no administrative configuration, so the list is empty.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And an MCP server "wiki" with the tools "read"
    And an MCP server "vault" that wants a token and has the tools "read"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": {
        "name": "A vault", "description": "Secrets of the payment team", "url": "{vault}", "prefix": "vault",
        "owner": { "type": "team", "id": "0193a000-0000-7000-8000-000000000011" }, "credentialMode": "oauth_per_person" } } }
      """
    And I remember the response value "/data/id" as "vaultServer"

  @operation:listServers:200
  Scenario: The servers come oldest first
    When "alice" calls GET "/v1/servers" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response lists the resources "{jiraServer}, {wikiServer}, {vaultServer}" in this order

  @operation:listServers:200
  Scenario: Servers are sorted by name and read page by page
    When "alice" calls GET "/v1/servers?sort=-name&page[size]=2" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{wikiServer}, {jiraServer}" in this order
    And the response matches the documented schema
    And I remember the response value "/links/next" as "next"
    When "alice" follows the link "{next}" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{vaultServer}" in this order

  Scenario Outline: Servers are filtered
    When "alice" calls GET "/v1/servers?<filter>" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "<servers>" in this order

    @operation:listServers:200
    Examples:
      | filter                                              | servers                     |
      | filter[status]=discovery_pending                    | {vaultServer}               |
      | filter[status]=pending_approval,discovery_pending   | {jiraServer}, {wikiServer}, {vaultServer} |
      | filter[owner]=0193a000-0000-7000-8000-000000000011        | {vaultServer}               |
      | filter[owner]={alice}                               | {jiraServer}, {wikiServer}  |
      | filter[search]=PAYMENT                              | {vaultServer}               |
      | filter[search]=wik                                  | {wikiServer}                |

  Scenario Outline: A search matches % and _ literally
    When "alice" calls GET "/v1/servers?filter[search]=<text>" on "mcp-gateway"
    Then the response status is 200
    And the response lists 0 resources

    @operation:listServers:200
    Examples:
      | text |
      | %25  |
      | _    |

  @operation:listServers:200
  Scenario: An approver reads the servers too
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "bob" calls GET "/v1/servers" on "mcp-gateway"
    Then the response status is 200
    And the response lists 3 resources

  @operation:listServers:403
  Scenario: Without a console permission the list is refused
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    When "dave" calls GET "/v1/servers" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  Scenario Outline: Invalid list parameters are refused
    When "alice" calls GET "/v1/servers?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:listServers:400
    Examples:
      | query                   |
      | filter[status]=active   |
      | sort=url                |
      | filter[name]=jira       |
      | page[size]=0            |
      | page[after]=not-a-cursor |

  @operation:listServers:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/servers" on the gateway
    Then the response status is 401
    And the response matches the documented schema
