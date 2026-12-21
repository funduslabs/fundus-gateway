@platform
Feature: List the recommended permissions of a server
  A server registered from a template offers the template's recommended
  permissions, resolved against the tools the server lists,
  so the administrator sees what each recommendation would grant before
  confirming it.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "tracker" with the tools "search, get_issue, create_issue"

  @operation:listRecommendedPermissions:200
  Scenario: The recommendations of a server's template are resolved against its tools
    Given "alice" registered the MCP server "tracker" from the template "stub-tracker" as "server"
    When "alice" calls GET "/v1/servers/{server}/recommended-permissions" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response has the header "etag"
    And the response lists the resources "{server}.read, {server}.write" in this order
    And the response value "/data/0/type" is "recommended-permissions"
    And the response value "/data/0/attributes/recommendation" is "read"
    And the response value "/data/0/attributes/templateId" is "stub-tracker"
    And the response value "/data/0/attributes/templateVersion" is "3"
    And the response value "/data/0/attributes/audience" is "everyone"
    And the response value "/data/0/attributes/description/de" is "Vorgänge lesen."
    And the response value "/data/0/attributes/tools/0/exposedName" is "tracker__search"
    And the response value "/data/0/attributes/tools/1/exposedName" is "tracker__get_issue"
    And the response value "/data/0/attributes/missingTools" is '[]'
    And the response value "/data/1/attributes/audience" is "selected_teams"
    And the response value "/data/1/attributes/tools/0/name" is "create_issue"
    And the response value "/data/1/attributes/missingTools" is '["delete_project"]'

  @operation:listRecommendedPermissions:200
  Scenario: The recommendations are read page by page, each page with the ETag of all of them
    Given "alice" registered the MCP server "tracker" from the template "stub-tracker" as "server"
    And "alice" calls GET "/v1/servers/{server}/recommended-permissions" on "mcp-gateway"
    And I remember the response header "etag" as "allEtag"
    When "alice" calls GET "/v1/servers/{server}/recommended-permissions?page[size]=1" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "{server}.read" in this order
    And the response header "etag" is "{allEtag}"
    And I remember the response value "/links/next" as "next"
    When "alice" follows the link "{next}" on "mcp-gateway"
    Then the response lists the resources "{server}.write" in this order
    And the response header "etag" is "{allEtag}"

  @operation:listRecommendedPermissions:400
  Scenario: A page size of 0 is refused
    Given "alice" registered the MCP server "tracker" from the template "stub-tracker" as "server"
    When "alice" calls GET "/v1/servers/{server}/recommended-permissions?page[size]=0" on "mcp-gateway"
    Then the response status is 400
    And the response matches the documented schema

  @operation:listRecommendedPermissions:200
  Scenario: Two servers of the same template have their own recommendations
    Given "alice" registered the MCP server "tracker" from the template "stub-tracker" as "server"
    And an MCP server "second" with the tools "search"
    And "alice" registered the MCP server "second" from the template "stub-tracker" as "secondServer"
    When "alice" calls GET "/v1/servers/{secondServer}/recommended-permissions" on "mcp-gateway"
    Then the response lists the resources "{secondServer}.read, {secondServer}.write" in this order
    And the response value "/data/0/attributes/tools/0/exposedName" is "second__search"
    And the response value "/data/1/attributes/missingTools" is '["create_issue","delete_project"]'

  @operation:listRecommendedPermissions:200
  Scenario: A server registered without a template has no recommendations
    Given "alice" registered the MCP server "tracker" as "server"
    When "alice" calls GET "/v1/servers/{server}/recommended-permissions" on "mcp-gateway"
    Then the response status is 200
    And the response lists 0 resources

  Scenario Outline: A server that does not exist or may not be managed is not found
    Given "alice" registered the MCP server "tracker" from the template "stub-tracker" as "server"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.approve_servers"
    When "<caller>" calls GET "/v1/servers/<id>/recommended-permissions" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:listRecommendedPermissions:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7001-8000-000000000000 |
      | dave   | {server}                       |

  @operation:listRecommendedPermissions:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/servers/0193a000-0000-7001-8000-000000000000/recommended-permissions" on the gateway
    Then the response status is 401
    And the response matches the documented schema
