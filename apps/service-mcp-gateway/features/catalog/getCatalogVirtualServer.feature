Feature: Get a virtual server of the catalog
  One virtual server as a business user sees it: the tools of its
  approved servers, their descriptions, whether the caller can use each
  now and whether one needs a personal connection. A virtual
  server that is missing, of another tenant or without a tool of an
  approved server is `404`.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiRead"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support", "slug": "support",
        "tools": [ { "toolId": "{jiraSearch}" }, { "toolId": "{wikiRead}" } ] } } }
      """
    And I remember the response value "/data/id" as "support"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Docs", "slug": "docs",
        "tools": [ { "toolId": "{wikiRead}" } ] } } }
      """
    And I remember the response value "/data/id" as "docs"

  @operation:getCatalogVirtualServer:200
  Scenario: A business user reads a virtual server with the tools they may use
    Given "alice" granted the permission "toolGrant" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{jiraSearch}" } } } } }
      """
    When "bob" calls GET "/v1/catalog/virtual-servers/{support}" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response has the header "etag"
    And the response header "cache-control" is "no-store"
    And the response matches the documented schema
    And the response value "/data/id" is "{support}"
    And the response value "/data/attributes/name" is "Support"
    And the response value "/data/attributes/mcpPath" is "/api/mcp-gateway/v1/mcp/support"
    And the response value "/data/type" is "catalog-virtual-servers"
    And the response value "/data/attributes/tools/0/exposedName" is "jira__search"
    And the response value "/data/attributes/tools/0/isUsable" is "true"
    And the response value "/data/attributes/tools/0/reason" is "null"
    And the response value "/data/attributes/tools/0/connection" is "not_required"
    And the response value "/data/attributes/tools/1/exposedName" is "wiki__read"
    And the response value "/data/attributes/tools/1/isUsable" is "false"
    And the response value "/data/attributes/tools/1/reason" is "permission_missing"

  @operation:getCatalogVirtualServer:200
  Scenario: The tools of a blocked server are not shown
    Given "alice" calls PATCH "/v1/servers/{wikiServer}" on "mcp-gateway" with the header "If-Match" "{wikiServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{wikiServer}", "attributes": { "status": "blocked" } } }
      """
    When "bob" calls GET "/v1/catalog/virtual-servers/{support}" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/tools/0/exposedName" is "jira__search"
    And the response has no value "/data/attributes/tools/1"

  Scenario Outline: A virtual server that does not exist or offers nothing is not found
    Given "alice" calls PATCH "/v1/servers/{wikiServer}" on "mcp-gateway" with the header "If-Match" "{wikiServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{wikiServer}", "attributes": { "status": "blocked" } } }
      """
    When "bob" calls GET "/v1/catalog/virtual-servers/<id>" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:getCatalogVirtualServer:404
    Examples:
      | id                             |
      | 0193a000-0000-7002-8000-000000000000 |
      | support                        |
      | {docs}                         |

  @operation:getCatalogVirtualServer:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/catalog/virtual-servers/{support}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
