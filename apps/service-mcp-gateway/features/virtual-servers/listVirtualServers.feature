@platform
Feature: List the virtual servers
  Holders of `mcp-gateway.manage_servers` read the tenant's virtual servers
  with their tools (.docs/api.md rule 4). Without it the list is empty.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support", "description": "Tickets of the service desk" } } }
      """
    And I remember the response value "/data/id" as "support"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Engineering", "slug": "eng" } } }
      """
    And I remember the response value "/data/id" as "engineering"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Finance", "slug": "finance" } } }
      """
    And I remember the response value "/data/id" as "finance"

  @operation:listVirtualServers:200
  Scenario: The virtual servers come oldest first
    When "alice" calls GET "/v1/virtual-servers" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response lists the resources "{support}, {engineering}, {finance}" in this order

  @operation:listVirtualServers:200
  Scenario: Virtual servers are sorted by name and read page by page
    When "alice" calls GET "/v1/virtual-servers?sort=-name&page[size]=2" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{support}, {finance}" in this order
    And I remember the response value "/links/next" as "next"
    When "alice" follows the link "{next}" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{engineering}" in this order

  Scenario Outline: Virtual servers are searched in name, slug and description
    When "alice" calls GET "/v1/virtual-servers?filter[search]=<text>" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "<virtual servers>" in this order

    @operation:listVirtualServers:200
    Examples:
      | text         | virtual servers |
      | SERVICE%20DESK | {support}     |
      | eng          | {engineering}   |
      | fin          | {finance}       |

  @operation:listVirtualServers:403
  Scenario: Without mcp-gateway.manage_servers the list is refused
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "bob" calls GET "/v1/virtual-servers" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  Scenario Outline: Invalid list parameters are refused
    When "alice" calls GET "/v1/virtual-servers?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:listVirtualServers:400
    Examples:
      | query                    |
      | sort=slug                |
      | filter[name]=support     |
      | page[size]=0             |
      | page[after]=not-a-cursor |
      | filter[search]=%00       |

  @operation:listVirtualServers:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/virtual-servers" on the gateway
    Then the response status is 401
    And the response matches the documented schema
