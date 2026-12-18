Feature: Readiness of the service
  Probes call /api/mcp-gateway/v1/health/ready at the service address without a credential.
  It checks PostgreSQL, Valkey and that the address guard of upstream calls
  has resolved every protected host once.

  @operation:getReadiness:200
  Scenario: The gateway is ready when PostgreSQL and Valkey answer
    When I call GET "/api/mcp-gateway/v1/health/ready" on the gateway
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response header "cache-control" is "no-store"
    And the response value "/data/attributes/status" is "pass"
    And the response value "/data/attributes/checks/postgres:connection/0/status" is "pass"
    And the response value "/data/attributes/checks/valkey:connection/0/status" is "pass"
    And the response value "/data/attributes/checks/upstream:protected-hosts/0/status" is "pass"
    And the response matches the documented schema

  @operation:getReadiness:503
  Scenario: The gateway is not ready without PostgreSQL
    Given a second gateway that cannot reach the database
    When I call GET "/api/mcp-gateway/v1/health/ready" on the gateway
    Then the response status is 503
    And the response value "/errors/0/code" is "unavailable"
    And the response value "/meta/checks/postgres:connection/0/status" is "fail"
    And the response value "/meta/checks/valkey:connection/0/status" is "pass"
    And the response matches the documented schema

  @operation:getReadiness:503
  Scenario: The gateway is not ready without Valkey
    Given a second gateway that cannot reach the valkey
    When I call GET "/api/mcp-gateway/v1/health/ready" on the gateway
    Then the response status is 503
    And the response value "/meta/checks/valkey:connection/0/status" is "fail"
    And the response value "/meta/checks/postgres:connection/0/status" is "pass"

  @operation:getReadiness:503
  Scenario: The gateway is not ready before its address guard knows every protected host
    Given a second gateway with a protected host that does not resolve
    When I call GET "/api/mcp-gateway/v1/health/ready" on the gateway
    Then the response status is 503
    And the response value "/errors/0/code" is "unavailable"
    And the response value "/meta/checks/upstream:protected-hosts/0/status" is "fail"
    And the response value "/meta/checks/postgres:connection/0/status" is "pass"
    And the response matches the documented schema
