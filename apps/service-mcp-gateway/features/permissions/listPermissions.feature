Feature: List the permissions
  Holders of `mcp-gateway.manage_servers` read the tenant's grants: of a
  server with its tools, of a tool, or of a user, service account or team.
  Grants show who may use what, so `mcp-gateway.use` and the other console
  permissions see an empty list (.docs/api.md rule 4).

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "bob" is a user of "acme"
    And the team "platform" of "acme"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "searchTool"
    And "alice" granted the permission "bobSearch" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{searchTool}" } } } } }
      """
    And "alice" granted the permission "platformJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "resources", "subject": { "type": "team", "id": "{platform}", "shouldIncludeSubteams": true } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And "alice" granted the permission "bobWiki" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{wikiServer}" } } } } }
      """

  @operation:listPermissions:200
  Scenario: The grants come oldest first
    When "alice" calls GET "/v1/permissions" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response lists the resources "{bobSearch}, {platformJira}, {bobWiki}" in this order

  @operation:listPermissions:200
  Scenario: Grants are read newest first, page by page
    When "alice" calls GET "/v1/permissions?sort=-createdAt&page[size]=2" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{bobWiki}, {platformJira}" in this order
    And I remember the response value "/links/next" as "next"
    When "alice" follows the link "{next}" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{bobSearch}" in this order

  Scenario Outline: Grants are filtered
    When "alice" calls GET "/v1/permissions?<filter>" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "<grants>" in this order

    @operation:listPermissions:200
    Examples:
      | filter                                      | grants                    |
      | filter[server]={jiraServer}                 | {bobSearch}, {platformJira} |
      | filter[tool]={searchTool}                   | {bobSearch}               |
      | filter[subject]={bob}                       | {bobSearch}, {bobWiki}    |
      | filter[subject]={platform}                  | {platformJira}            |
      | filter[access]=resources,sampling           | {platformJira}            |
      | filter[server]={wikiServer}&filter[subject]={bob} | {bobWiki}           |

  Scenario Outline: Without mcp-gateway.manage_servers the list is refused
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "<permission>"
    When "carol" calls GET "/v1/permissions" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:listPermissions:403
    Examples:
      | permission                  |
      | mcp-gateway.use             |
      | mcp-gateway.approve_servers |
      | mcp-gateway.use_kill_switch |

  Scenario Outline: A malformed query is refused
    When "alice" calls GET "/v1/permissions?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:listPermissions:400
    Examples:
      | query                   |
      | filter[access]=all      |
      | sort=subject            |
      | page[size]=0            |

  @operation:listPermissions:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/permissions" on the gateway
    Then the response status is 401
    And the response matches the documented schema
