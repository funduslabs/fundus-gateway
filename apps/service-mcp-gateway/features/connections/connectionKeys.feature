Feature: Encrypt people's connections with the data key of their tenant
  People's tokens and the secrets of the clients the gateway registers at a
  target system are encrypted with the data key of their tenant, as every
  stored secret (envelope encryption with `keyManagement`). A gateway that
  encrypted them before with the key ring `connections.encryptionKeys` keeps
  reading them with it, and every start moves them to the data keys with the
  same binding, so nobody has to connect again.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an OAuth authorization server "atlas" whose access tokens live 3600 seconds
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And "alice" connected their account to the server "wikiServer"
    And "alice" calls GET "/v1/approvals?filter[subject]={wikiServer}" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "approval"
    And "alice" calls POST "/v1/approvals/{approval}/approve" on "mcp-gateway"
    And "alice" calls GET "/v1/servers/{wikiServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "wikiRead"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": {
        "name": "Knowledge", "slug": "knowledge", "tools": [ { "toolId": "{wikiRead}" } ] } } }
      """
    And "alice" granted the permission "bobRead" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{wikiRead}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And "bob" connected their account to the server "wikiServer"

  @operation:callMcp:200
  Scenario: A new connection is encrypted with the data key of the tenant
    Then the connection of "bob" to the server "wikiServer" is encrypted with the data key of its tenant
    When "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the last tools/call request of the MCP server "wiki" carried an access token of "bob" from "atlas"

  @operation:callMcp:200
  Scenario: A connection encrypted with connections.encryptionKeys keeps working and moves to the data key at the start
    Given the connection of "bob" to the server "wikiServer" was stored with the key ring of connections.encryptionKeys
    When "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the last tools/call request of the MCP server "wiki" carried an access token of "bob" from "atlas"
    Given a gateway with the master keys "k1" of which "k1" is active
    Then the connection of "bob" to the server "wikiServer" is encrypted with the data key of its tenant
    When "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the last tools/call request of the MCP server "wiki" carried an access token of "bob" from "atlas"
    And no token of "atlas" appears in a response, the outbox, an event or the gateway's log

  @operation:createConnectionAuthorization:409
  Scenario: A gateway without key management connects no account
    Given a gateway without key management
    When "bob" calls POST "/v1/connection-authorizations" on "mcp-gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 409
    And the response matches the documented schema
    And the response value "/errors/0/code" is "connections_unavailable"
    And the response value "/errors/0/detail" matches "configure keyManagement"
