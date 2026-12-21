@platform
Feature: Get a catalog template
  One template of the catalog, which the console shows before a server is
  registered from it.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"

  @operation:getTemplate:200
  Scenario: An administrator reads a template
    When "alice" calls GET "/v1/templates/stub-tracker" on "mcp-gateway"
    Then the response status is 200
    And the response has the header "etag"
    And the response matches the documented schema
    And the response value "/data/id" is "stub-tracker"
    And the response value "/data/attributes/name" is "Stub Tracker"
    And the response value "/data/attributes/credentialMode" is "none"
    And the response value "/data/attributes/oauth" is "null"
    And the response value "/data/attributes/suggestedPrefix" is "tracker"
    And the response value "/data/attributes/recommendedPermissions/1/tools" is '["create_issue","delete_project"]'

  Scenario Outline: A template the catalog does not have is not found
    When "alice" calls GET "/v1/templates/<id>" on "mcp-gateway"
    Then the response status is 404
    And the response value "/errors/0/code" is "not_found"
    And the response matches the documented schema

    @operation:getTemplate:404
    Examples:
      | id           |
      | stub-unknown |
      | Not_A_Slug   |

  @operation:getTemplate:403
  Scenario: Reading a template needs the permission to manage servers
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    When "dave" calls GET "/v1/templates/stub-tracker" on "mcp-gateway"
    Then the response status is 403
    And the response matches the documented schema

  @operation:getTemplate:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/templates/stub-tracker" on the gateway
    Then the response status is 401
    And the response matches the documented schema
