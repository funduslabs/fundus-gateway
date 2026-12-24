Feature: The gateway never waits for its own database connections
  Every tenant's requests share the connections of one pool per replica. A
  tool call names its person by a pseudonym, whose key is encrypted with the
  data key of the tenant, and that key is read or created while the call
  holds a connection. However many calls need a key that is not in memory,
  each is answered. A request that gets no connection in time is refused, so
  whatever holds the connections never blocks the gateway for good.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And the product "mcp-gateway" is enabled for the organization "globex"
    And "carol" is a user of "globex"
    And "carol" holds the permission "mcp-gateway.use"
    And "carol" holds the permission "mcp-gateway.manage_servers"
    And "carol" holds the permission "mcp-gateway.approve_servers"
    And "carol" calls POST "/v1/gateway" on "mcp-gateway"

  @operation:callMcp:200
  Scenario: More first calls of a tenant than the pool has connections are all answered, and another tenant is served meanwhile
    Given an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" created the virtual server "wiki" with every tool of "{wikiServer}"
    And "alice" granted the permission "aliceWiki" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{wikiServer}" } } } } }
      """
    And "carol" registered the MCP server "wiki" as "globexServer"
    And "carol" created the virtual server "wiki" with every tool of "{globexServer}"
    And "carol" granted the permission "carolWiki" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{carol}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{globexServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And the outbox of "globex" delivered everything
    And a gateway with 3 database connections, each waited for at most "10s"
    When "alice" 30 times and "carol" once call the MCP tool "wiki__read" at "/v1/mcp/wiki" on that gateway at the same time
    Then all 31 calls at the same time were completed
    And "acme" has 1 data key
    And "globex" has 1 data key
    When "carol" calls GET "/v1/servers" on the gateway directly
    Then the response status is 200

  @operation:getSettings:200
  Scenario: A request that gets no database connection in time is refused, and the gateway serves again once one is free
    Given "alice" holds the permission "mcp-gateway.read_audit"
    And "carol" holds the permission "mcp-gateway.read_audit"
    And a gateway with 2 database connections, each waited for at most "1s"
    When something holds the writers' lock of "acme" while "alice" calls GET "/v1/settings" 2 times on that gateway
    And "carol" calls GET "/v1/settings" on the gateway directly
    Then the response status is 503
    And the response value "/errors/0/code" is "database_unavailable"
    And the metric "db_client_connection_timeouts" of that gateway counts a timeout of the pool "service-mcp-gateway"
    When the writers' lock is released
    Then the 2 requests that held the connections were answered with the status 200
    When "carol" calls GET "/v1/settings" on the gateway directly
    Then the response status is 200
