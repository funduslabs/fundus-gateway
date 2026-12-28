Feature: Complete connecting your account to a target system
  The target system redirects the person's browser to the gateway's
  callback of the server, through the platform with their session. The code is exchanged with PKCE, the tokens are stored encrypted
  as the person's connection, and the browser returns to "My connections"
  in the console. A `state` completes only for the person it was issued
  to and only once. The person who registered a server that waited for
  their connection sees it discovered with the new token.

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
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read, write"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"

  @smoke @operation:completeConnectionAuthorization:303 @operation:createConnectionAuthorization:201
  @operation:getServer:200 @operation:listApprovals:200 @operation:listServerTools:200
  @event:gateway.connection.created @event:gateway.server.updated
  Scenario: The registering person connects, and the waiting server is discovered with their token
    When "alice" calls GET "/v1/servers/{wikiServer}" on "gateway"
    Then the response value "/data/attributes/discoveryNextStep" is "connect_account"
    When "alice" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    And "alice" authorizes at the target system
    Then the response status is 303
    And the response header "location" is "/gateway/connections?connected={wikiServer}"
    And the OAuth authorization server "atlas" received 1 token request with the grant "authorization_code"
    And the last tools/list request of the MCP server "wiki" carried an access token of "alice" from "atlas"
    And the actor of the last event "gateway.connection.created" of "acme" in the outbox is a pseudonym
    And the platform received the event "gateway.connection.created" with:
      """
      { "tenantId": "{acme}",
        "actor": { "type": "user" }, "data": { "serverId": "{wikiServer}" } }
      """
    And the platform received the event "gateway.server.updated" with:
      """
      { "actor": { "type": "user", "id": "{alice}" },
        "data": { "serverId": "{wikiServer}", "changedFields": ["status", "discoveredAt"] } }
      """
    When "alice" calls GET "/v1/servers/{wikiServer}" on "gateway"
    Then the response value "/data/attributes/status" is "pending_approval"
    And the response value "/data/attributes/discoveryNextStep" is "null"
    When "alice" calls GET "/v1/servers/{wikiServer}/tools" on "gateway"
    Then the response lists 2 resources
    When "alice" calls GET "/v1/approvals?filter[subject]={wikiServer}" on "gateway"
    Then the response lists 1 resource
    And the response value "/data/0/attributes/reason" is "The registering person connected their account."
    And no token of "atlas" appears in a response, the outbox, an event or the gateway's log

  @operation:completeConnectionAuthorization:303 @operation:createConnectionAuthorization:201
  @operation:getServer:200 @event:gateway.connection.created
  Scenario: A waiting server that refuses to list its tools keeps waiting, and the person learns why
    Given an MCP server "notes" that accepts the tokens of "atlas" and refuses to list its tools with the error -32600
    And "alice" registered the MCP server "notes" with the credential mode "oauth_per_person" as "notesServer"
    And I note the end of the gateway's log
    When "alice" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{notesServer}" } } }
      """
    And "alice" authorizes at the target system
    Then the response status is 303
    And the response header "location" is "/gateway/connections?connected={notesServer}&discovery=upstream_rpc_error"
    And the outbox holds 1 event "gateway.connection.created" of "acme"
    And the gateway logged "pending discovery after connecting failed" since, with:
      """
      { "level": "warn", "serverId": "{notesServer}", "reason": "upstream_rpc_error", "rpcErrorCode": -32600 }
      """
    When "alice" calls GET "/v1/servers/{notesServer}" on "gateway"
    Then the response value "/data/attributes/status" is "discovery_pending"
    And the response value "/data/attributes/discoveryNextStep" is "connect_account"

  @operation:completeConnectionAuthorization:303 @operation:createConnectionAuthorization:201
  @event:gateway.connection.created
  Scenario: Connecting again replaces the connection
    Given "alice" connected their account to the server "wikiServer"
    When "alice" connected their account to the server "wikiServer"
    Then the outbox holds 2 events "gateway.connection.created" of "acme"
    And the OAuth authorization server "atlas" registered 1 client

  @operation:completeConnectionAuthorization:303 @operation:createConnectionAuthorization:201
  @operation:getServer:200
  Scenario: An authorization the person declines stores nothing
    Given the OAuth authorization server "atlas" declines every authorization
    When "alice" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    And "alice" authorizes at the target system
    Then the response status is 303
    And the response header "location" is "/gateway/connections?server={wikiServer}&error=oauth_authorization_denied"
    And the outbox holds 0 events "gateway.connection.created" of "acme"
    When "alice" calls GET "/v1/servers/{wikiServer}" on "gateway"
    Then the response value "/data/attributes/status" is "discovery_pending"

  @operation:completeConnectionAuthorization:303 @event:gateway.connection.created
  Scenario: A callback is used once
    Given "alice" connected their account to the server "wikiServer"
    When "alice" calls GET "{callbackPath}" on "gateway"
    Then the response status is 303
    And the response header "location" is "/gateway/connections?server={wikiServer}&error=oauth_state_invalid"
    And the outbox holds 1 event "gateway.connection.created" of "acme"

  @operation:completeConnectionAuthorization:303 @operation:createConnectionAuthorization:201
  Scenario: Another person cannot complete someone's authorization
    When "alice" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    And "alice" authorizes at the target system without returning to the gateway
    And "bob" calls GET "{callbackPath}" on "gateway"
    Then the response status is 303
    And the response header "location" is "/gateway/connections?server={wikiServer}&error=oauth_state_invalid"
    And the outbox holds 0 events "gateway.connection.created" of "acme"

  @operation:completeConnectionAuthorization:303
  Scenario: A callback without a state is refused
    Given "alice" calls POST "/v1/connection-authorizations" on "gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    When "alice" calls GET "/v1/connection-authorizations/callback/{wikiServer}?code=abc" on "gateway"
    Then the response status is 303
    And the response header "location" is "/gateway/connections?server={wikiServer}&error=oauth_callback_invalid"

  @operation:completeConnectionAuthorization:404
  Scenario: The callback of an unknown server is not found
    When "alice" calls GET "/v1/connection-authorizations/callback/0193a000-0000-7001-8000-0000000000fe?code=abc&state=x" on "gateway"
    Then the response status is 404
    And the response matches the documented schema

  @operation:completeConnectionAuthorization:404
  Scenario: A malformed server id is not found
    When "alice" calls GET "/v1/connection-authorizations/callback/jira?code=abc" on "gateway"
    Then the response status is 404
    And the response matches the documented schema

  @operation:completeConnectionAuthorization:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/connection-authorizations/callback/{wikiServer}" on the gateway
    Then the response status is 401
