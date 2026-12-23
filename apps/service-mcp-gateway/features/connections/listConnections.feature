Feature: List your connections
  "My connections" lists the person's own connections to target systems:
  the server, whether calls use it (`active`) or the person has to connect
  again (`broken`), when they connected and when the gateway last sent its
  token. Never a token, and never another person's connections.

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

  @smoke @operation:listConnections:200
  Scenario: A person lists their own connections, without tokens
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists 1 resource
    And the response value "/data/0/type" is "connections"
    And the response value "/data/0/relationships/server/data/id" is "{wikiServer}"
    And the response value "/data/0/attributes/serverName" is "The wiki server"
    And the response value "/data/0/attributes/status" is "active"
    And the response value "/data/0/attributes/connectedAt" matches "^\d{4}-\d{2}-\d{2}T"
    And the response value "/data/0/attributes/lastUsedAt" is "null"
    And no token of "atlas" appears in a response, the outbox, an event or the gateway's log

  @operation:listConnections:200
  Scenario: Another person's connections are not listed
    When "carol" calls GET "/v1/connections" on "mcp-gateway"
    Then the response status is 200
    And the response lists 0 resources

  @operation:completeConnectionAuthorization:303 @operation:createConnectionAuthorization:201
  @operation:listConnections:200
  Scenario: A connection made for an earlier OAuth configuration is broken until the person connects again
    Given "alice" calls GET "/v1/servers/{wikiServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "wikiEtag"
    And "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": { "scopes": ["read"] } } } }
      """
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response value "/data/0/attributes/status" is "broken"
    When "bob" connected their account to the server "wikiServer"
    And "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response lists 1 resource
    And the response value "/data/0/attributes/status" is "active"

  @operation:listConnections:200
  Scenario: Connections are filtered by server and read page by page
    Given an MCP server "notes" that accepts the tokens of "atlas" and has the tools "list"
    And "alice" registered the MCP server "notes" with the credential mode "oauth_per_person" as "notesServer"
    And "alice" calls GET "/v1/connections?sort=connectedAt" on "mcp-gateway"
    And the response value "/data/0/relationships/server/data/id" is "{wikiServer}"
    And "alice" connected their account to the server "notesServer"
    When "alice" calls GET "/v1/connections?page[size]=1" on "mcp-gateway"
    Then the response lists 1 resource
    And the response value "/data/0/relationships/server/data/id" is "{notesServer}"
    And I remember the response value "/links/next" as "next"
    When "alice" follows the link "{next}" on "mcp-gateway"
    Then the response lists 1 resource
    And the response value "/data/0/relationships/server/data/id" is "{wikiServer}"
    When "alice" calls GET "/v1/connections?filter[server]={notesServer}" on "mcp-gateway"
    Then the response lists 1 resource
    And the response value "/data/0/relationships/server/data/id" is "{notesServer}"

  Scenario Outline: A malformed query is refused
    When "bob" calls GET "/v1/connections?<query>" on "mcp-gateway"
    Then the response status is 400
    And the response value "/errors/0/code" is "invalid_request"
    And the response matches the documented schema

    @operation:listConnections:400
    Examples:
      | query               |
      | sort=serverName     |
      | page[size]=0        |
      | page[after]=garbage |

  @operation:listConnections:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/connections" on the gateway
    Then the response status is 401
    And the response matches the documented schema
