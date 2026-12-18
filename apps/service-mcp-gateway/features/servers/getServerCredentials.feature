Feature: Read the credential configuration of a server
  How the gateway reaches a server's target system: the credential mode set
  at registration and, for `secret_reference` and `dynamic_secret`, the
  secret reference and how the credential is sent upstream. It
  names where a secret lies, so only those who may change the server read
  it; it never holds a value.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.connect_accounts"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "vault" that wants a token and has the tools "read"
    And "alice" registered the MCP server "vault" with the credential mode "secret_reference" as "server"

  @operation:getServerCredentials:200
  Scenario: An administrator reads a configuration that is not set yet
    When "alice" calls GET "/v1/servers/{server}/credentials" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response has the header "etag"
    And the response matches the documented schema
    And the response value "/data/type" is "server-credentials"
    And the response value "/data/id" is "{server}"
    And the response value "/data/attributes/mode" is "secret_reference"
    And the response value "/data/attributes/reference" is "null"
    And the response value "/data/attributes/injection" is "null"
    And the response value "/data/attributes/updatedAt" is "null"

  @operation:getServerCredentials:200
  Scenario: A server without a secret reference shows its mode only
    Given an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    When "alice" calls GET "/v1/servers/{jiraServer}/credentials" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/mode" is "none"
    And the response value "/data/attributes/reference" is "null"

  @operation:getServer:200 @operation:getServerCredentials:404
  Scenario: An approver who may not change the server does not see its credential configuration
    Given "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.connect_accounts"
    And "bob" holds the permission "mcp-gateway.approve_servers"
    When "bob" calls GET "/v1/servers/{server}" on "mcp-gateway"
    Then the response status is 200
    When "bob" calls GET "/v1/servers/{server}/credentials" on "mcp-gateway"
    Then the response status is 404

  @operation:getServerCredentials:404
  Scenario: An unknown server is not found
    When "alice" calls GET "/v1/servers/0193a000-0000-7001-8000-0000000000fe/credentials" on "mcp-gateway"
    Then the response status is 404
    And the response matches the documented schema

  @operation:getServerCredentials:200
  Scenario: An oauth_per_person server shows how people connect and the callback to register
    Given an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    When "alice" calls GET "/v1/servers/{wikiServer}/credentials" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/mode" is "oauth_per_person"
    And the response value "/data/attributes/oauth/issuer" is "null"
    And the response value "/data/attributes/oauth/clientId" is "null"
    And the response value "/data/attributes/oauth/redirectUri" matches "^http://127\.0\.0\.1:\d+/api/mcp-gateway/v1/connection-authorizations/callback/{wikiServer}$"

  @operation:getServerCredentials:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/servers/{server}/credentials" on the gateway
    Then the response status is 401
    And the response matches the documented schema
