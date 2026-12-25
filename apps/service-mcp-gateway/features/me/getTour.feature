Feature: Get how far the caller got in the guided tour
  The console leads people through its pages and lets them continue where
  they stopped, in any browser. So the service keeps how far each person
  got, for that person alone.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"

  @smoke @operation:getTour:200
  Scenario: Whoever never took the tour is told so
    When "alice" calls GET "/v1/me/tour" on "mcp-gateway"
    Then the response status is 200
    And the response has the header "etag"
    And the response value "/data/type" is "tours"
    And the response value "/data/id" is "{alice}"
    And the response value "/data/attributes/status" is "not_started"
    And the response value "/data/attributes/focus" is "null"
    And the response value "/data/attributes/step" is "null"
    And the response value "/data/attributes/call" is "none"
    And the response matches the documented schema

  @operation:getTour:200
  Scenario: Each person has their own tour, and each organization its own people
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "erin" is a user of "globex"
    And "erin" holds the permission "mcp-gateway.use"
    And "alice" is at the step "stopped" of the tour "general"
    When "alice" calls GET "/v1/me/tour" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "running"
    And the response value "/data/attributes/step" is "stopped"
    When "bob" calls GET "/v1/me/tour" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "not_started"
    When "erin" calls GET "/v1/me/tour" on "mcp-gateway"
    Then the response value "/data/attributes/status" is "not_started"

  @operation:getTour:403
  Scenario: A service account takes no tour, nor does anyone without the gateway
    Given "robot" is a service account of "acme"
    And "robot" holds the permission "mcp-gateway.use"
    And "carol" is a user of "acme"
    When "robot" calls GET "/v1/me/tour" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "forbidden"
    And the response matches the documented schema
    When "carol" calls GET "/v1/me/tour" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"

  @operation:getTour:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/me/tour" on the gateway
    Then the response status is 401
    And the response matches the documented schema
