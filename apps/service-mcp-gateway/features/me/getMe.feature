@platform
Feature: Get the caller
  The gateway takes tenant and principal only from the product JWT the
  platform proxy forwards, and shows them back.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"

  @smoke @operation:getMe:200
  Scenario: A user reaches the gateway through the platform proxy
    When "alice" calls GET "/v1/me" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response has the header "etag"
    And the response header "cache-control" is "no-store"
    And the response value "/data/type" is "callers"
    And the response value "/data/id" is "{alice}"
    And the response value "/data/attributes/tenantId" is "{acme}"
    And the response value "/data/attributes/principalType" is "user"
    And the response value "/data/attributes/actingClientId" is "null"
    And the response matches the documented schema

  @operation:getMe:200
  Scenario: An MCP client acting for a user is named
    When "alice" calls GET "/v1/me" on "mcp-gateway" through the application "claude"
    Then the response status is 200
    And the response value "/data/attributes/actingClientId" is "{claude}"
    And the response matches the documented schema

  @operation:getMe:200
  Scenario: A service account reaches the gateway
    Given "robot" is a service account of "acme"
    And "robot" holds the permission "mcp-gateway.use"
    When "robot" calls GET "/v1/me" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/principalType" is "service_account"

  @operation:getMe:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/me" on the gateway
    Then the response status is 401
    And the response header "www-authenticate" is "Bearer"
    And the response value "/errors/0/code" is "unauthenticated"
    And the response matches the documented schema

  @operation:getMe:200
  Scenario: Callers of two organizations each get their own tenant
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "erin" is a user of "globex"
    And "erin" holds the permission "mcp-gateway.use"
    When "erin" calls GET "/v1/me" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/id" is "{erin}"
    And the response value "/data/attributes/tenantId" is "{globex}"
    When "alice" calls GET "/v1/me" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/tenantId" is "{acme}"
