Feature: Unknown paths and methods
  Nitro answers them, written as JSON:API error documents.

  Scenario: An unknown path is a 404
    When I call GET "/v1/unknown" on the gateway
    Then the response status is 404
    And the response content type is "application/vnd.api+json"
    And the response value "/errors/0/code" is "not_found"

  Scenario: Another method of a known path is a 405
    When I call POST "/v1/me" on the gateway
    Then the response status is 405
    And the response has the header "allow"

  Scenario: The component carrier is not an operation
    When I call GET "/_openapi/components" on the gateway
    Then the response status is 404
