Feature: Get the client setup of a virtual server
  "Connect" in Claude, Cursor or VS Code: the MCP URL of a virtual server
  at the tenant origin and, per client, the configuration, a command and
  an install link where the client has one. Nothing in it is
  secret: the client finds the authorization server through the `401` of
  the MCP URL. Any holder of `mcp-gateway.use` reads it for every virtual
  server the catalog shows; any other virtual server is `404`.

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
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" calls GET "/v1/servers/{jiraServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "jiraSearch"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": { "name": "Support desk", "slug": "support",
        "tools": [ { "toolId": "{jiraSearch}" } ] } } }
      """
    And I remember the response value "/data/id" as "support"

  @smoke @operation:getClientSetup:200
  Scenario: A business user gets the URL and the configuration of every client
    When "bob" calls GET "/v1/catalog/virtual-servers/{support}/client-setup" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response has the header "etag"
    And the response header "cache-control" is "no-store"
    And the response matches the documented schema
    And the response value "/data/type" is "client-setups"
    And the response value "/data/id" is "{support}"
    And the response value "/data/attributes/name" is "Support desk"
    And the response value "/data/attributes/slug" is "support"
    And the response value "/data/attributes/mcpUrl" is "{tenantOrigin}/api/mcp-gateway/v1/mcp/support"
    And the response value "/data/attributes/clients/claude/configPath" is ".mcp.json"
    And the response value "/data/attributes/clients/claude/config" is "{\"mcpServers\":{\"support\":{\"type\":\"http\",\"url\":\"{tenantOrigin}/api/mcp-gateway/v1/mcp/support\"}}}"
    And the response value "/data/attributes/clients/claude/command" is "claude mcp add --transport http support '{tenantOrigin}/api/mcp-gateway/v1/mcp/support'"
    And the response value "/data/attributes/clients/claude/installUrl" is "null"
    And the response value "/data/attributes/clients/cursor/configPath" is "~/.cursor/mcp.json"
    And the response value "/data/attributes/clients/cursor/config" is "{\"mcpServers\":{\"support\":{\"url\":\"{tenantOrigin}/api/mcp-gateway/v1/mcp/support\"}}}"
    And the response value "/data/attributes/clients/cursor/command" is "null"
    And the response value "/data/attributes/clients/cursor/installUrl" matches "^cursor://anysphere\.cursor-deeplink/mcp/install\?name=support&config="
    And the install link at "/data/attributes/clients/cursor/installUrl" carries the configuration:
      """
      { "url": "{tenantOrigin}/api/mcp-gateway/v1/mcp/support" }
      """
    And the response value "/data/attributes/clients/vscode/configPath" is ".vscode/mcp.json"
    And the response value "/data/attributes/clients/vscode/config" is "{\"servers\":{\"support\":{\"type\":\"http\",\"url\":\"{tenantOrigin}/api/mcp-gateway/v1/mcp/support\"}}}"
    And the response value "/data/attributes/clients/vscode/command" is "code --add-mcp '{\"name\":\"support\",\"type\":\"http\",\"url\":\"{tenantOrigin}/api/mcp-gateway/v1/mcp/support\"}'"
    And the response value "/data/attributes/clients/vscode/installUrl" matches "^vscode:mcp/install\?"
    And the install link at "/data/attributes/clients/vscode/installUrl" carries the configuration:
      """
      { "name": "support", "type": "http", "url": "{tenantOrigin}/api/mcp-gateway/v1/mcp/support" }
      """
    And the response value "/data/attributes/clients/generic/config" is "{\"mcpServers\":{\"support\":{\"type\":\"http\",\"url\":\"{tenantOrigin}/api/mcp-gateway/v1/mcp/support\"}}}"
    And the response value "/data/attributes/clients/generic/configPath" is "null"

  @operation:getClientSetup:200
  Scenario: The setup holds no credential
    When "bob" calls GET "/v1/catalog/virtual-servers/{support}/client-setup" on "mcp-gateway"
    Then the response status is 200
    And the response does not contain "Bearer"
    And the response does not contain "token"
    And the response does not contain "secret"

  @operation:getClientSetup:200
  Scenario: A user without a grant for any of its tools gets the setup too
    The catalog shows the virtual server to every holder of `mcp-gateway.use`
    (.docs/api.md rule 6), so the person can connect and then ask for access.
    Given "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    When "carol" calls GET "/v1/catalog/virtual-servers/{support}/client-setup" on "mcp-gateway"
    Then the response status is 200

  Scenario Outline: A virtual server the catalog does not show has no setup
    Given "alice" calls PATCH "/v1/servers/{jiraServer}" on "mcp-gateway" with the header "If-Match" "{jiraServerEtag}" and:
      """
      { "data": { "type": "servers", "id": "{jiraServer}", "attributes": { "status": "blocked" } } }
      """
    When "bob" calls GET "/v1/catalog/virtual-servers/<id>/client-setup" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:getClientSetup:404
    Examples:
      | id                             |
      | 0193a000-0000-7002-8000-000000000000 |
      | support                        |
      | {support}                      |

  @operation:getClientSetup:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/catalog/virtual-servers/{support}/client-setup" on the gateway
    Then the response status is 401
    And the response matches the documented schema
