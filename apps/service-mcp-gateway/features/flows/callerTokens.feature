Feature: The gateway calls the platform for its caller with exchanged JWTs
  The gateway never sends the JWT it received to another service. For the
  caller of a request it exchanges that JWT at the platform's token endpoint
  (token exchange) and calls with the JWT it gets. The first received JWT of a
  caller is kept, so later requests reuse the exchanged JWT instead of
  exchanging again. An entry is kept per receiver, tenant, principal, client
  and scope; it is used until shortly before the received JWT's expiry,
  dropped when the platform answers 401 to its JWT, and at most
  `platform.callerTokenCacheSize` entries are kept, the oldest going first.
  Only tokens are reused, never a decision, and no token is logged.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And the product "mcp-gateway" is enabled for the organization "globex"
    And "carol" is a user of "globex"
    And "carol" holds the permission "mcp-gateway.use"
    And a gateway that serves mutual TLS, reaches the platform at its internal address and keeps the tokens of at most 2 callers
    And requests to the gateway present a client certificate of the internal authority

  @operation:listCatalogVirtualServers:200
  Scenario: A caller's later requests reuse the JWT exchanged for the first
    When "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    And the JWT of the last request was exchanged
    When "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    And the JWT of the last request was not exchanged
    And the platform's internal address exchanged 1 JWT of "alice"
    And the platform's internal address never got a JWT the gateway received as a bearer token

  @operation:listCatalogVirtualServers:200
  Scenario: Another client, principal or tenant gets an exchange of its own
    When "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    When "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly through the application "mcp-client"
    Then the response status is 200
    And the JWT of the last request was exchanged
    When "bob" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    And the JWT of the last request was exchanged
    When "carol" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    And the JWT of the last request was exchanged

  @operation:listCatalogVirtualServers:200
  Scenario: A JWT the platform answers 401 to is dropped and the next request exchanges its own
    When "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    Given the platform's internal address answers the next call with a bearer token with 401
    When "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    When "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    And the JWT of the last request was exchanged

  @operation:listCatalogVirtualServers:200
  Scenario: Beyond the size limit the oldest caller exchanges again
    When "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    And "bob" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    And "carol" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    And "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    And the JWT of the last request was exchanged
    And the platform's internal address exchanged 2 JWTs of "alice"

  @operation:listCatalogVirtualServers:200
  Scenario: No received or exchanged JWT appears in the gateway's log
    When "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    And "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    And the gateway's log contains none of the JWTs it received or sent
