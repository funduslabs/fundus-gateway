@platform
Feature: Get a virtual server
  One virtual server with its tools and its strong `ETag`. A tool whose
  server is blocked, rejected or removed stays selected but is shown as
  unavailable: it is neither listed nor callable through the virtual
  server. A caller without `mcp-gateway.manage_servers` is refused with
  `403` before the virtual server is looked up; one that is missing or of
  another tenant is `404`.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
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
    And I remember the response value "/data/id" as "virtualServer"
    And I remember the response header "etag" as "virtualServerEtag"

  @operation:getVirtualServer:200
  Scenario: An administrator reads a virtual server
    When "alice" calls GET "/v1/virtual-servers/{virtualServer}" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response header "etag" is "{virtualServerEtag}"
    And the response matches the documented schema
    And the response value "/data/attributes/slug" is "support"
    And the response value "/data/attributes/tools/0/exposedName" is "jira__search"
    And the response value "/data/attributes/tools/0/isAvailable" is "true"
    And the response value "/data/attributes/tools/1/exposedName" is "wiki__read"

  @operation:getVirtualServer:200
  Scenario: The tools of a blocked server stay selected but are unavailable
    Given "alice" calls PATCH "/v1/servers/{jiraServer}" on "mcp-gateway" with the header "If-Match" "{jiraServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{jiraServer}", "attributes": { "status": "blocked" } } }
      """
    When "alice" calls GET "/v1/virtual-servers/{virtualServer}" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/tools/0/toolId" is "{jiraSearch}"
    And the response value "/data/attributes/tools/0/isAvailable" is "false"
    And the response value "/data/attributes/tools/1/isAvailable" is "true"

  @operation:getVirtualServer:200
  Scenario: The tools of a removed server stay selected with their names but are unavailable
    Given "alice" calls DELETE "/v1/servers/{wikiServer}" on "mcp-gateway" with the header "If-Match" "{wikiServerEtag}"
    When "alice" calls GET "/v1/virtual-servers/{virtualServer}" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/tools/1/toolId" is "{wikiRead}"
    And the response value "/data/attributes/tools/1/exposedName" is "wiki__read"
    And the response value "/data/attributes/tools/1/serverId" is "{wikiServer}"
    And the response value "/data/attributes/tools/1/isAvailable" is "false"
    And the response value "/data/attributes/tools/0/isAvailable" is "true"

  Scenario Outline: A virtual server that does not exist is not found
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.approve_servers"
    When "<caller>" calls GET "/v1/virtual-servers/<id>" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:getVirtualServer:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7002-8000-000000000000 |
      | alice  | support                        |

  Scenario Outline: A caller without manage_servers is refused before the virtual server is looked up
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.approve_servers"
    When "<caller>" calls GET "/v1/virtual-servers/<id>" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:getVirtualServer:403
    Examples:
      | caller | id                             |
      | dave   | {virtualServer}                |
      | dave   | 0193a000-0000-7002-8000-000000000000 |

  @operation:getVirtualServer:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/virtual-servers/{virtualServer}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
