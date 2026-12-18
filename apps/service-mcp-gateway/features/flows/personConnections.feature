Feature: The connections of a deleted or deactivated person are revoked
  A person's connections to target systems hold refresh tokens, which
  outlive the person's account in the platform. On `user.deleted` and on
  `user.deactivated` the gateway revokes each grant at its target where
  the target offers revocation and deletes the tokens, with
  `mcp-gateway.connection.revoked` by the gateway. A
  deactivated person keeps their grants and pseudonym and connects again
  once reactivated.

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
    And an OAuth authorization server "atlas"
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And "alice" connected their account to the server "wikiServer"
    And "alice" calls GET "/v1/approvals?filter[subject]={wikiServer}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"
    And "alice" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    And "bob" connected their account to the server "wikiServer"
    And the outbox of "acme" delivered everything

  Scenario Outline: The connections of a person are revoked at the target on <event>
    When the platform delivers "<event>" for "bob"
    Then the response status is 204
    And the OAuth authorization server "atlas" revoked a grant of "bob"
    And the platform received the event "mcp-gateway.connection.revoked" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "system" }, "data": { "serverId": "{wikiServer}" } }
      """
    And the outbox holds 1 event "mcp-gateway.connection.revoked" of "acme"
    And the outbox holds <erasures> events "mcp-gateway.person.erased" of "acme"
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response lists 0 resources
    And no token of "atlas" appears in a response, the outbox, an event or the gateway's log

    @operation:listConnections:200 @operation:receivePlatformEvent:204 @event:mcp-gateway.connection.revoked
    @event:mcp-gateway.person.erased @event:platform.user.deactivated @event:platform.user.deleted
    Examples:
      | event                     | erasures |
      | platform.user.deleted     | 1        |
      | platform.user.deactivated | 0        |
