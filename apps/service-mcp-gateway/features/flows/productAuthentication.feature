Feature: Only the platform's product JWT reaches the gateway
  Every operation under /v1 and /mcp accepts exactly one credential: the
  JWT the platform signs for the audience "mcp-gateway". Callers at the tenant origin are authenticated by the platform
  proxy; a credential sent to the service directly is refused. There is no tenancy mode: the same configuration
  serves every tenant, and a JWT is accepted only when its issuer is that of the tenant origin the request came
  through.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"

  @smoke @operation:getMe:200
  Scenario: A product JWT of the platform is accepted
    When "alice" calls GET "/v1/me" on the gateway directly
    Then the response status is 200
    And the response value "/data/id" is "{alice}"
    And the response value "/data/attributes/tenantId" is "{acme}"

  @operation:getMe:200
  Scenario: One configuration serves several tenants
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "bob" is a user of "globex"
    And "bob" holds the permission "mcp-gateway.use"
    When "bob" calls GET "/v1/me" on the gateway directly
    Then the response status is 200
    And the response value "/data/attributes/tenantId" is "{globex}"
    When "alice" calls GET "/v1/me" on the gateway directly
    Then the response status is 200
    And the response value "/data/attributes/tenantId" is "{acme}"

  @operation:getMe:401
  Scenario: A JWT whose issuer is another tenant's is refused
    When "alice" calls GET "/v1/me" on the gateway directly through the tenant origin "http://globex.example.com"
    Then the response status is 401
    And the response value "/errors/0/code" is "unauthenticated"

  @operation:getMe:401
  Scenario: A platform credential sent directly is refused
    When "alice" calls GET "/v1/me" on the gateway directly with her platform token
    Then the response status is 401
    And the response value "/errors/0/code" is "unauthenticated"

  @operation:getMe:401
  Scenario: A JWT of the platform for another audience is refused
    Given the gateway holds its platform access token for "acme" as "platformToken"
    When I call GET "/v1/me" on the gateway with the bearer token "{platformToken}"
    Then the response status is 401
    And the response header "www-authenticate" is "Bearer"
    And the response value "/errors/0/code" is "unauthenticated"

  @operation:getMe:401
  Scenario: A product JWT whose audience was changed is refused
    Given "alice" holds a product JWT whose claim "aud" is changed to "notes" as "otherAudience"
    When I call GET "/v1/me" on the gateway with the bearer token "{otherAudience}"
    Then the response status is 401

  @operation:getMe:401
  Scenario: A product JWT whose tenant was changed is refused
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "alice" holds a product JWT whose claim "tenantId" is changed to "{globex}" as "otherTenant"
    When I call GET "/v1/me" on the gateway with the bearer token "{otherTenant}"
    Then the response status is 401

  @operation:getMe:401
  Scenario: A product JWT signed with another key is refused
    Given "alice" holds a product JWT signed with a key the platform never published as "forged"
    When I call GET "/v1/me" on the gateway with the bearer token "{forged}"
    Then the response status is 401

  @operation:getMe:401
  Scenario: Something that is not a JWT is refused
    When I call GET "/v1/me" on the gateway with the bearer token "not-a-jwt"
    Then the response status is 401

  @operation:getMe:503
  Scenario: Without the platform's signing keys the gateway answers 503
    Given a second gateway that cannot reach the platform
    When "alice" calls GET "/v1/me" on the gateway directly
    Then the response status is 503
    And the response value "/errors/0/code" is "platform_unavailable"
