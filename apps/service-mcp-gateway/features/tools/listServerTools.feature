Feature: List the tools of a server
  The tools of a server as its last discovery found them: every definition
  as the server listed it and the name clients see, which is stored once
  and never derived again. Each tool is an object in
  SpiceDB, linked to its tenant and its one server.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"

  @operation:listServerTools:200
  Scenario: The snapshot holds every field of a definition
    Given an MCP server "jira" with the tool:
      """
      { "name": "create_issue", "title": "Create an issue", "description": "Creates a Jira issue.",
        "inputSchema": { "type": "object", "properties": { "summary": { "type": "string" } }, "required": ["summary"] },
        "outputSchema": { "type": "object", "properties": { "key": { "type": "string" } } },
        "annotations": { "destructiveHint": false, "openWorldHint": true },
        "_meta": { "vendor": "stub" } }
      """
    And "alice" registered the MCP server "jira" as "server"
    When "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response lists 1 resource
    And the response value "/data/0/type" is "tools"
    And the response value "/data/0/attributes/name" is "create_issue"
    And the response value "/data/0/attributes/exposedName" is "jira__create_issue"
    And the response value "/data/0/attributes/title" is "Create an issue"
    And the response value "/data/0/attributes/description" is "Creates a Jira issue."
    And the response value "/data/0/attributes/inputSchema/required/0" is "summary"
    And the response value "/data/0/attributes/outputSchema/properties/key/type" is "string"
    And the response value "/data/0/attributes/annotations/openWorldHint" is "true"
    And the response value "/data/0/relationships/server/data/id" is "{server}"
    And I remember the response value "/data/0/id" as "tool"
    And SpiceDB has the relationship "mcp_gateway/tool:{tool}#tenant@tenant:{acme}"
    And SpiceDB has the relationship "mcp_gateway/tool:{tool}#server@mcp_gateway/server:{server}"
    And SpiceDB has no relationship "mcp_gateway/tool:{tool}#approved@mcp_gateway/gateway:{acme}"

  @operation:listServerTools:200
  Scenario: A name that does not fit is derived, with part of its hash
    Given an MCP server "wiki" with the tools "search.pages, a_tool_whose_name_is_far_too_long_to_be_exposed_with_its_prefix"
    And "alice" registered the MCP server "wiki" as "server"
    When "alice" calls GET "/v1/servers/{server}/tools" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/0/attributes/exposedName" matches "^wiki__a_tool_whose_name_is_far_too_long_to_be_exposed_w_[0-9a-f]{8}$"
    And the response value "/data/1/attributes/exposedName" matches "^wiki__search_pages_[0-9a-f]{8}$"

  @operation:listServerTools:200
  Scenario: Tools are read page by page, by name
    Given an MCP server "jira" with the tools "search, create_issue, archive"
    And "alice" registered the MCP server "jira" as "server"
    When "alice" calls GET "/v1/servers/{server}/tools?page[size]=2&sort=-name" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/0/attributes/name" is "search"
    And the response value "/data/1/attributes/name" is "create_issue"
    And I remember the response value "/links/next" as "next"
    When "alice" follows the link "{next}" on "mcp-gateway"
    Then the response lists 1 resource
    And the response value "/data/0/attributes/name" is "archive"

  @operation:listServerTools:400
  Scenario: Invalid list parameters are refused
    Given an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "server"
    When "alice" calls GET "/v1/servers/{server}/tools?sort=createdAt" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

  Scenario Outline: The tools of a server that does not exist are not found
    Given an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "server"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    When "<caller>" calls GET "/v1/servers/<id>/tools" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:listServerTools:404
    Examples:
      | caller | id                             |
      | alice  | 0193a000-0000-7001-8000-000000000000 |

  Scenario Outline: A caller without a console permission is refused before the server is looked up
    Given an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "server"
    And "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    When "<caller>" calls GET "/v1/servers/<id>/tools" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

    @operation:listServerTools:403
    Examples:
      | caller | id                             |
      | dave   | {server}                       |
      | dave   | 0193a000-0000-7001-8000-000000000000 |

  @operation:listServerTools:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/servers/0193a000-0000-7001-8000-000000000000/tools" on the gateway
    Then the response status is 401
    And the response matches the documented schema
