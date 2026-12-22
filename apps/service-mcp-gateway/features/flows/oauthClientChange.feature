@platform
Feature: What a change of the pre-registered OAuth client does to people's connections
  An administrator enters, changes and removes the OAuth client of an
  `oauth_per_person` server in the console, which says beforehand what
  happens to the connections people have. Every change stops them all: the
  gateway has to find the target again, which it does when the next person
  connects. From then on the connections made with the same client at the
  same issuer are used again; those of another client are not.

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
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And "acme" has the platform secret "secret://oauth/ATLAS_CLIENT_SECRET" with the value "secret-of-atlas"
    And "alice" has the right "use" on the secret folder "/oauth" of "acme"
    And an OAuth authorization server "atlas"
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And the OAuth authorization server "atlas" knows the client "fundus" with the secret "secret-of-atlas" for the server "wikiServer"
    And "alice" calls GET "/v1/servers/{wikiServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "wikiEtag"
    And "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": {
        "issuer": "{atlasIssuer}", "clientId": "fundus", "clientSecretReference": "secret://oauth/ATLAS_CLIENT_SECRET",
        "tokenEndpointAuthMethod": "client_secret_basic" } } } }
      """
    And I remember the response header "etag" as "wikiEtag"
    And "alice" connected their account to the server "wikiServer"
    And "alice" calls GET "/v1/approvals?filter[subject]={wikiServer}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"
    And "alice" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    And "bob" connected their account to the server "wikiServer"

  @operation:updateServerCredentials:200 @operation:listConnections:200
  Scenario: With the same client, every connection works again once one person has connected
    When "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": {
        "issuer": "{atlasIssuer}", "clientId": "fundus", "clientSecretReference": "secret://oauth/ATLAS_CLIENT_SECRET",
        "tokenEndpointAuthMethod": "client_secret_post" } } } }
      """
    Then the response status is 200
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response value "/data/0/attributes/status" is "broken"
    When "alice" connected their account to the server "wikiServer"
    And "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response value "/data/0/attributes/status" is "active"

  @operation:updateServerCredentials:200 @operation:listConnections:200
  Scenario: After the client is removed, everyone connects again with the client the gateway registers
    When "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": {
        "issuer": "{atlasIssuer}" } } } }
      """
    Then the response status is 200
    And the response value "/data/attributes/oauth/clientId" is "null"
    When "alice" connected their account to the server "wikiServer"
    And "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response value "/data/0/attributes/status" is "broken"
    When "bob" connected their account to the server "wikiServer"
    And "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response lists 1 resource
    And the response value "/data/0/attributes/status" is "active"
