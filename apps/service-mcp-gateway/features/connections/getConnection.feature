Feature: Get your connection
  A person reads one of their own connections with its strong `ETag`,
  which revoking it needs. Never a token, and never another person's
  connection.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.connect_accounts"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "bob" holds the permission "mcp-gateway.connect_accounts"
    And "carol" is a user of "acme"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.connect_accounts"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an OAuth authorization server "atlas"
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And "alice" connected their account to the server "wikiServer"
    And "alice" calls GET "/v1/approvals?filter[subject]={wikiServer}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"
    And "alice" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    And "bob" connected their account to the server "wikiServer"
    And "bob" calls GET "/v1/connections" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "bobConnection"

  @operation:getConnection:200
  Scenario: A person reads their connection with its ETag, without tokens
    When "bob" calls GET "/v1/connections/{bobConnection}" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response has the header "ETag"
    And the response value "/data/id" is "{bobConnection}"
    And the response value "/data/relationships/server/data/id" is "{wikiServer}"
    And no token of "atlas" appears in a response, the outbox, an event or the gateway's log

  @operation:getConnection:200
  Scenario: A sparse fieldset leaves out the other attributes
    When "bob" calls GET "/v1/connections/{bobConnection}?fields[connections]=status" on "mcp-gateway"
    Then the response status is 200
    And the response has the header "ETag"
    And the response value "/data/id" is "{bobConnection}"
    And the response has no value "/data/attributes/connectedAt"
    And the response value "/data/attributes/status" is "active"

  @operation:getConnection:404
  Scenario: Another person's connection is not found
    When "carol" calls GET "/v1/connections/{bobConnection}" on "mcp-gateway"
    Then the response status is 404
    And the response matches the documented schema

  @operation:getConnection:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/connections/{bobConnection}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
