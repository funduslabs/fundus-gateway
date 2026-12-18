Feature: Liveness of the process
  Probes call /api/mcp-gateway/v1/health/live at the service address without a credential.

  @operation:getLiveness:200
  Scenario: A running gateway is live
    When I call GET "/api/mcp-gateway/v1/health/live" on the gateway
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response header "cache-control" is "no-store"
    And the response value "/data/attributes/status" is "pass"
    And the response matches the documented schema

  @operation:getLiveness:200
  Scenario: The gateway stays live while a dependency is down
    Given a second gateway that cannot reach the database
    When I call GET "/api/mcp-gateway/v1/health/live" on the gateway
    Then the response status is 200
