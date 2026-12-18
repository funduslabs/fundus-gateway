Feature: Name and version of the running build
  Operators call /api/mcp-gateway/v1/version at the service address without a credential.

  @operation:getVersion:200
  Scenario: The gateway reports its name, version and API versions
    When I call GET "/api/mcp-gateway/v1/version" on the gateway
    Then the response status is 200
    And the response header "cache-control" is "no-store"
    And the response value "/data/attributes/name" is "service-mcp-gateway"
    And the response value "/data/attributes/version" matches "^\d+\.\d+\.\d+"
    And the response value "/data/attributes/apiVersions/0" is "v1"
    And the response matches the documented schema
