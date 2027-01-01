Feature: Start connecting your account to a target system
  A person connects their own account at the target system of an
  `oauth_per_person` server once, through the gateway. Starting
  answers the authorization URL their browser goes to: the gateway finds
  the target's authorization server from the server's Protected Resource
  Metadata, at the address the server names when it asks for a sign-in or
  else at the well-known one, and registers a client there, once per server, and the URL
  carries PKCE, the resource indicator and a `state` bound to the person
  and the server.

  Background:
    Given the product "gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "gateway.use"
    And "alice" holds the permission "gateway.connect_accounts"
    And "alice" holds the permission "gateway.manage_servers"
    And "alice" holds the permission "gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "gateway.use"
    And "bob" holds the permission "gateway.connect_accounts"
    And "alice" calls POST "/v1/gateway" on "gateway"
    And an OAuth authorization server "atlas"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" with the credential mode "oauth_per_person" as "jiraServer"

  @operation:createConnectionAuthorization:502
  Scenario: A target system without Protected Resource Metadata cannot be connected
    When "bob" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{jiraServer}" } } }
      """
    Then the response status is 502
    And the response matches the documented schema
    And the response value "/errors/0/code" is "oauth_discovery_failed"

  @operation:createConnectionAuthorization:201
  Scenario: The authorization URL carries PKCE, the scopes and the resource
    Given an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    When "alice" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the response value "/data/type" is "connection-authorizations"
    And the response value "/data/id" matches "^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"
    And the response value "/data/attributes/serverId" is "{wikiServer}"
    And the response value "/data/attributes/authorizationUrl" matches "^{atlasIssuer}/authorize\?"
    And the response value "/data/attributes/expiresAt" matches "^\d{4}-"
    And the authorization URL asks for the scope "read" and the resource "{wiki}"
    And the OAuth authorization server "atlas" registered 1 client
    And the outbox holds 0 events "gateway.connection.created" of "acme"

  @operation:createConnectionAuthorization:201
  Scenario Outline: The metadata is found where the server offers it
    Given an MCP server "wiki" that accepts the tokens of "atlas", offers its metadata only at the <place> and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    When "alice" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 201
    And the response value "/data/attributes/authorizationUrl" matches "^{atlasIssuer}/authorize\?"
    And the authorization URL asks for the scope "read" and the resource "{wiki}"
    And the MCP server "wiki" was called only through the way out, for "acme"

    Examples:
      | place                    |
      | well-known path          |
      | address in its challenge |

  @operation:createConnectionAuthorization:201
  Scenario: With a configured issuer and no scopes, the authorization URL carries the scopes of the server's metadata
    Given an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And "alice" calls GET "/v1/servers/{wikiServer}/credentials" on "gateway"
    And I remember the response header "etag" as "wikiEtag"
    And "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": {
        "issuer": "{atlasIssuer}", "clientId": "fundus", "tokenEndpointAuthMethod": "none" } } } }
      """
    And the response status is 200
    When "alice" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 201
    And the response matches the documented schema
    And the authorization URL asks for the scope "read" and no resource
    And the OAuth authorization server "atlas" registered 0 clients

  @operation:createConnectionAuthorization:404 @operation:getServer:200
  Scenario: Only the person who registered a server waiting for their connection may start
    Given an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    When "alice" calls GET "/v1/servers/{wikiServer}" on "gateway"
    Then the response value "/data/attributes/status" is "discovery_pending"
    When "bob" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 404
    And the response matches the documented schema

  @operation:createConnectionAuthorization:409
  Scenario: A server reached without a personal connection needs none
    Given an MCP server "plain" with the tools "read"
    And "alice" registered the MCP server "plain" as "plainServer"
    When "bob" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{plainServer}" } } }
      """
    Then the response status is 409
    And the response matches the documented schema
    And the response value "/errors/0/code" is "connection_not_required"

  @operation:createConnectionAuthorization:503
  Scenario: An authorization server that does not answer is reported
    Given an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And the OAuth authorization server "atlas" is down
    When "alice" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 503
    And the response matches the documented schema
    And the response value "/errors/0/code" is "oauth_target_unavailable"

  @operation:createConnectionAuthorization:502
  Scenario Outline: An authorization server at an address the way out refuses is reported
    Given an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And "alice" calls GET "/v1/servers/{wikiServer}/credentials" on "gateway"
    And I remember the response header "etag" as "wikiEtag"
    And "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": {
        "issuer": "<issuer>", "clientId": "fundus", "tokenEndpointAuthMethod": "none" } } } }
      """
    And the response status is 200
    When "alice" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 502
    And the response matches the documented schema
    And the response value "/errors/0/code" is "oauth_url_forbidden"

    Examples:
      | issuer                      |
      | https://169.254.169.254     |
      | https://blocked.example.com |

  @operation:createConnectionAuthorization:403
  Scenario: A service account, which cannot hold gateway.connect_accounts, cannot authorize in a browser
    Given "robot" is a service account of "acme"
    And "robot" holds the permission "gateway.use"
    When "robot" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{jiraServer}" } } }
      """
    Then the response status is 403
    And the response matches the documented schema
    And the response value "/errors/0/code" is "permission_missing"

  @operation:createConnectionAuthorization:403
  Scenario: A person without gateway.connect_accounts cannot connect an account
    Given "carol" is a user of "acme"
    And "carol" holds the permission "gateway.use"
    When "carol" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{jiraServer}" } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"

  @operation:createConnectionAuthorization:404
  Scenario: An unknown server is not found
    When "bob" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "0193a000-0000-7001-8000-0000000000fe" } } }
      """
    Then the response status is 404

  @operation:createConnectionAuthorization:400
  Scenario: A document without a server is refused
    When "bob" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": {} } }
      """
    Then the response status is 400
    And the response matches the documented schema
    And the response value "/errors/0/source/pointer" is "/data/attributes/serverId"

  @operation:createConnectionAuthorization:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/connection-authorizations" on the gateway
    Then the response status is 401
