Feature: OAuth per person: each person calls a target system with their own account
  A server registered with `oauth_per_person` is called with the token of
  the person who calls, never with someone else's or the client's. The
  server and its authorization server are called through the way out of
  the platform's gateway, for the tenant. The person connects once; the gateway renews the access token
  when it expires and stores the rotated refresh token. A call without a
  usable connection is refused with the link to "My connections"; a
  connection the target no longer renews, or the person revoked, is removed. The definition checks
  use the connection of the person who registered the server.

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
    And "alice" granted the permission "carolRead" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{carol}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{wikiRead}" } } } } }
      """
    And the outbox of "acme" delivered everything

  @smoke @operation:callMcp:200
  Scenario: A person calls with their own token, never the client's
    Given "bob" connected their account to the server "wikiServer"
    When "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "complete" at "/result/resultType"
    And the last tools/call request of the MCP server "wiki" carried an access token of "bob" from "atlas"
    And the last call to the MCP server "wiki" has no header "Cookie"
    And no token of "atlas" appears in a response, the outbox, an event or the gateway's log
    And the MCP server "wiki" was called only through the way out, for "acme"
    And the OAuth authorization server "atlas" was called only through the way out, for "acme"

  @operation:callMcp:200
  Scenario: A person without a connection is told where to connect
    When "carol" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/error/code" is "-31004"
    And the response value "/error/data/reason" is "connection_missing"
    And the response value "/error/data/url" matches "/mcp-gateway/connections\?server={wikiServer}$"
    And the response value "/error/message" matches "connect your account at"
    And the MCP server "wiki" received no call

  @operation:callMcp:200
  Scenario: A token the target rejects is renewed on the next call
    Given "bob" connected their account to the server "wikiServer"
    And the OAuth authorization server "atlas" expired every access token
    When "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "-31004" at "/error/code"
    And the event stream's last message has the value "connection_missing" at "/error/data/reason"
    And the event stream's last message has the value "connection_rejected" at "/error/data/cause"
    When "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the OAuth authorization server "atlas" received 1 token request with the grant "refresh_token"
    And the last tools/call request of the MCP server "wiki" carried an access token of "bob" from "atlas"

  @operation:callMcp:200 @event:mcp-gateway.connection.revoked
  Scenario: A connection the target no longer renews is removed
    Given "bob" connected their account to the server "wikiServer"
    And the OAuth authorization server "atlas" ended every grant of "bob"
    And "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    When "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response value "/error/code" is "-31004"
    And the response value "/error/data/cause" is "connection_revoked"
    And the platform received the event "mcp-gateway.connection.revoked" with:
      """
      { "tenantId": "{acme}",
        "actor": { "type": "system" }, "data": { "serverId": "{wikiServer}" } }
      """
    When "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the response value "/error/data/cause" is "connection_missing"

  @operation:callMcp:200 @operation:deleteConnection:204 @operation:getConnection:200
  @operation:listCatalogVirtualServers:200 @operation:listConnections:200
  Scenario: "My connections" shows the last use, and a revoked connection refuses the next call
    Given "bob" connected their account to the server "wikiServer"
    And "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    When "bob" calls GET "/v1/connections" on "mcp-gateway"
    Then the response value "/data/0/attributes/lastUsedAt" matches "^\d{4}-\d{2}-\d{2}T"
    And I remember the response value "/data/0/id" as "bobConnection"
    And "bob" calls GET "/v1/connections/{bobConnection}" on "mcp-gateway"
    And I remember the response header "ETag" as "bobConnectionEtag"
    When "bob" calls DELETE "/v1/connections/{bobConnection}" on "mcp-gateway" with the header "If-Match" "{bobConnectionEtag}"
    Then the response status is 204
    And the OAuth authorization server "atlas" revoked a grant of "bob"
    When "bob" calls the MCP tool "wiki__read" at "/v1/mcp/knowledge" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response value "/error/code" is "-31004"
    And the response value "/error/data/reason" is "connection_missing"
    And the response value "/error/data/url" matches "/mcp-gateway/connections\?server={wikiServer}$"
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response value "/data/0/attributes/tools/0/connection" is "missing"

  @operation:listCatalogVirtualServers:200
  Scenario: The catalog shows whether the person is connected, also after the OAuth configuration changed
    Given "alice" calls GET "/v1/servers/{wikiServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "wikiEtag"
    And "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "{wikiEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": { "scopes": ["read"] } } } }
      """
    And "bob" connected their account to the server "wikiServer"
    When "bob" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response value "/data/0/attributes/tools/0/connection" is "connected"
    When "carol" calls GET "/v1/catalog/virtual-servers" on "mcp-gateway"
    Then the response value "/data/0/attributes/tools/0/connection" is "missing"

  @event:mcp-gateway.tool.definition_changed
  Scenario: The definition checks list the tools with the registering person's connection
    Given "bob" connected their account to the server "wikiServer"
    When the MCP server "wiki" now lists the tools "read, write"
    Then the platform received the event "mcp-gateway.tool.definition_changed" with:
      """
      { "actor": { "type": "system" }, "data": { "serverId": "{wikiServer}", "change": "added" } }
      """
    And the last tools/list request of the MCP server "wiki" carried an access token of "alice" from "atlas"

  Rule: Access tokens that expire soon are renewed before the call

    Background:
      Given an OAuth authorization server "brief" whose access tokens live 5 seconds
      And an MCP server "notes" that accepts the tokens of "brief" and has the tools "list"
      And "alice" registered the MCP server "notes" with the credential mode "oauth_per_person" as "notesServer"
      And "alice" connected their account to the server "notesServer"
      And "alice" calls GET "/v1/approvals?filter[subject]={notesServer}" on "mcp-gateway"
      And I remember the response value "/data/0/id" as "notesApproval"
      And "alice" calls POST "/v1/approvals/{notesApproval}/approve" on "mcp-gateway"
      And "alice" calls GET "/v1/servers/{notesServer}/tools" on "mcp-gateway"
      And I remember the response value "/data/0/id" as "notesList"
      And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
        """
        { "data": { "type": "virtual-servers", "attributes": {
          "name": "Notes", "slug": "notes", "tools": [ { "toolId": "{notesList}" } ] } } }
        """
      And "alice" granted the permission "bobList" with:
        """
        { "data": { "type": "permissions",
          "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
          "relationships": { "tool": { "data": { "type": "tools", "id": "{notesList}" } } } } }
        """
      And "alice" granted the permission "carolList" with:
        """
        { "data": { "type": "permissions",
          "attributes": { "access": "tools", "subject": { "type": "user", "id": "{carol}" } },
          "relationships": { "tool": { "data": { "type": "tools", "id": "{notesList}" } } } } }
        """
      And the outbox of "acme" delivered everything

    @operation:callMcp:200
    Scenario: A token that expires within 30 seconds is renewed first, and the rotated grant is kept
      Given "bob" connected their account to the server "notesServer"
      When "bob" calls the MCP tool "notes__list" at "/v1/mcp/notes" on "mcp-gateway" with the arguments '{}'
      Then the event stream's last message has the value "complete" at "/result/resultType"
      When "bob" calls the MCP tool "notes__list" at "/v1/mcp/notes" on "mcp-gateway" with the arguments '{}'
      Then the event stream's last message has the value "complete" at "/result/resultType"
      And the last tools/call request of the MCP server "notes" carried an access token of "bob" from "brief"
