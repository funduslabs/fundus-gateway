Feature: The gateway's manifest
  The platform reads /.well-known/fundus-manifest from the service address.

  @operation:getManifest:200
  Scenario: The gateway serves its manifest
    When I call GET "/.well-known/fundus-manifest" on the gateway
    Then the response status is 200
    And the response content type is "application/json"
    And the response value "/slug" is "mcp-gateway"
    And the response value "/name/en" is "MCP Gateway"
    And the response value "/permissions/1/name" is "approve_servers"
    And the response value "/permissions/1/title/de" is "MCP-Server freigeben"
    And the response value "/notifications/0/event" is "mcp-gateway.server.registered"
    And the response value "/notifications/0/title/en" is "MCP server waits for approval"
    And the response has no value "/events"
    And the response value "/oauthResources/0" matches "^/v1/mcp/[{]virtualServer[}]$"
    And the response value "/schema" matches "definition mcp_gateway/server"
    And the response matches the documented schema
    And the response is a manifest the platform accepts
