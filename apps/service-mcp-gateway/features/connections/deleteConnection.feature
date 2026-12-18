Feature: Revoke your connection
  A person revokes one of their own connections at any time. The gateway
  asks the target to revoke the grant where it offers revocation (RFC
  7009), then deletes the encrypted tokens, also when the target does not
  answer, and emits `mcp-gateway.connection.revoked` naming the person by
  pseudonym. The revocation names the version of the connection it
  confirms (`If-Match`). Nobody revokes another person's connection.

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
    And "bob" calls GET "/v1/connections/{bobConnection}" on "mcp-gateway"
    And I remember the response header "ETag" as "bobConnectionEtag"
    And the outbox of "acme" delivered everything

  @operation:deleteConnection:204 @operation:deleteConnection:404 @operation:listConnections:200
  @event:mcp-gateway.connection.revoked
  Scenario: A person revokes their connection at the target and in the gateway
    When "bob" calls DELETE "/v1/connections/{bobConnection}" on "mcp-gateway" with the header "If-Match" "{bobConnectionEtag}"
    Then the response status is 204
    And the response has no body
    And the OAuth authorization server "atlas" revoked a grant of "bob"
    And the actor of the last event "mcp-gateway.connection.revoked" of "acme" in the outbox is a pseudonym
    And the platform received the event "mcp-gateway.connection.revoked" with:
      """
      { "tenantId": "{acme}",
        "actor": { "type": "user" }, "data": { "serverId": "{wikiServer}" } }
      """
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response lists 0 resources
    When "bob" calls DELETE "/v1/connections/{bobConnection}" on "mcp-gateway" with the header "If-Match" "{bobConnectionEtag}"
    Then the response status is 404
    And no token of "atlas" appears in a response, the outbox, an event or the gateway's log

  @operation:deleteConnection:204 @operation:listConnections:200 @event:mcp-gateway.connection.revoked
  Scenario: The tokens are deleted when the target does not answer
    Given the OAuth authorization server "atlas" is down
    When "bob" calls DELETE "/v1/connections/{bobConnection}" on "mcp-gateway" with the header "If-Match" "{bobConnectionEtag}"
    Then the response status is 204
    And the outbox holds 1 event "mcp-gateway.connection.revoked" of "acme"
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response lists 0 resources

  @operation:deleteConnection:204 @operation:listConnections:200
  Scenario: A connection made for an earlier OAuth configuration is deleted without asking the target
    Given "alice" calls GET "/v1/servers/{wikiServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "wikiEtag"
    And "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": { "scopes": ["read"] } } } }
      """
    And "bob" calls GET "/v1/connections/{bobConnection}" on "mcp-gateway"
    And I remember the response header "ETag" as "bobConnectionEtag"
    When "bob" calls DELETE "/v1/connections/{bobConnection}" on "mcp-gateway" with the header "If-Match" "{bobConnectionEtag}"
    Then the response status is 204
    And the OAuth authorization server "atlas" revoked no grant
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response lists 0 resources

  @operation:deleteConnection:428 @operation:listConnections:200
  Scenario: A revocation without If-Match is refused
    When "bob" calls DELETE "/v1/connections/{bobConnection}" on "mcp-gateway"
    Then the response status is 428
    And the response matches the documented schema
    And the OAuth authorization server "atlas" revoked no grant
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response lists 1 resource

  @operation:deleteConnection:412 @operation:listConnections:200
  Scenario: A revocation of a connection that changed since it was read is refused
    Given "alice" calls GET "/v1/servers/{wikiServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "wikiEtag"
    And "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": { "scopes": ["read"] } } } }
      """
    When "bob" calls DELETE "/v1/connections/{bobConnection}" on "mcp-gateway" with the header "If-Match" "{bobConnectionEtag}"
    Then the response status is 412
    And the response matches the documented schema
    And the outbox holds 0 events "mcp-gateway.connection.revoked" of "acme"
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response lists 1 resource

  @operation:deleteConnection:404 @operation:listConnections:200
  Scenario: Another person's connection is not found
    When "carol" calls DELETE "/v1/connections/{bobConnection}" on "mcp-gateway" with the header "If-Match" "{bobConnectionEtag}"
    Then the response status is 404
    And the response matches the documented schema
    When "alice" calls DELETE "/v1/connections/{bobConnection}" on "mcp-gateway" with the header "If-Match" "{bobConnectionEtag}"
    Then the response status is 404
    And the OAuth authorization server "atlas" revoked no grant
    And the outbox holds 0 events "mcp-gateway.connection.revoked" of "acme"
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response lists 1 resource

  @operation:deleteConnection:404
  Scenario: A malformed connection id is not found
    When "bob" calls DELETE "/v1/connections/srv_01" on "mcp-gateway"
    Then the response status is 404

  @operation:deleteConnection:401
  Scenario: Without a product JWT the gateway answers 401
    When I call DELETE "/v1/connections/{bobConnection}" on the gateway
    Then the response status is 401
    And the response matches the documented schema
