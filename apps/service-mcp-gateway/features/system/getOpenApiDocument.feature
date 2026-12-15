Feature: The OpenAPI document of version 1
  The API gateway of the installation reads the gateway's OpenAPI document
  at /.well-known/fundus-openapi/v1, without a credential: the committed
  openapi/v1.json, with every operation below /api/mcp-gateway/v1/.

  @operation:getOpenApiDocument:200
  Scenario: The gateway publishes its OpenAPI document
    When I call GET "/.well-known/fundus-openapi/v1" on the gateway
    Then the response status is 200
    And the response content type is "application/json"
    And the response header "cache-control" is "no-store"
    And the response value "/info/title" is "Fundus MCP Gateway API"
    And the response has the value "/paths/~1api~1mcp-gateway~1v1~1servers"
    And the response has the value "/paths/~1api~1mcp-gateway~1v1~1mcp~1{id}"
    And the response matches the documented schema
