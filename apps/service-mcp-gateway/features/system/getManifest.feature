Feature: The gateway's manifest
  The platform reads /fundus-manifest.json from the service address. It is
  the manifest of @fundusstack/mcp-gateway-contracts.

  @operation:getManifest:200
  Scenario: The gateway serves its manifest
    When I call GET "/fundus-manifest.json" on the gateway
    Then the response status is 200
    And the response content type is "application/json"
    And the response value "/manifestVersion" is "1"
    And the response value "/id" is "mcp-gateway"
    And the response value "/name/en" is "MCP Gateway"
    And the response value "/eventPrefix" is "mcp_gateway"
    And the response value "/oauthResources/0" matches "^/v1/mcp/[{]id[}]$"
    And the response matches the documented schema
    And the response is a manifest the platform accepts
