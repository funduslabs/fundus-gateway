@platform
Feature: List the catalog templates
  Catalog templates let the platform team register a vendor's MCP server
  without researching it: the URL with its tenant-specific parts, the
  credential mode and OAuth setup, recommended permissions and
  descriptions in English and German. They ship with the
  gateway or come from files of its configuration, as the test templates
  do, and are the same for every tenant.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"

  @operation:listTemplates:200
  Scenario: An administrator lists the templates, ordered by vendor and name
    When "alice" calls GET "/v1/templates" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response lists the resources "atlassian-rovo, microsoft-365, servicenow, stub-microsoft-365, stub-rovo, stub-servicenow, stub-sso, stub-tracker" in this order
    And the response value "/data/7/type" is "templates"
    And the response value "/data/7/attributes/version" is "3"
    And the response value "/data/7/attributes/vendor" is "Stub Labs"
    And the response value "/data/7/attributes/description/de" is "Vorgänge des Stub-Trackers."
    And the response value "/data/7/attributes/checkedAt" is "2026-12-01"
    And the response value "/data/7/attributes/url/pattern" matches "^http://127\.0\.0\.1:\{port\}/mcp$"
    And the response value "/data/7/attributes/url/variables/0/name" is "port"
    And the response value "/data/7/attributes/recommendedPermissions/0/audience" is "everyone"
    And the response value "/data/6/attributes/oauth/clientRegistration" is "client_id_metadata_document"
    And the response value "/data/6/attributes/oauth/scopes" is '["read","write"]'

  @operation:listTemplates:200
  Scenario: The catalog is read page by page
    When "alice" calls GET "/v1/templates?page[size]=3" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists the resources "atlassian-rovo, microsoft-365, servicenow" in this order
    And I remember the response value "/links/next" as "next"
    When "alice" follows the link "{next}" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "stub-microsoft-365, stub-rovo, stub-servicenow" in this order

  @operation:listTemplates:200
  Scenario: A sparse fieldset returns only the attributes asked for
    When "alice" calls GET "/v1/templates?page[size]=1&fields[templates]=name,vendor" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "atlassian-rovo" in this order
    And the response has the value "/data/0/attributes/vendor"
    And the response has no value "/data/0/attributes/url"

  @operation:listTemplates:400
  Scenario: A page size above 200 is refused
    When "alice" calls GET "/v1/templates?page[size]=201" on "mcp-gateway"
    Then the response status is 400
    And the response matches the documented schema

  @operation:listTemplates:403
  Scenario: Reading templates needs the permission to manage servers
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    And "dave" holds the permission "mcp-gateway.approve_servers"
    When "dave" calls GET "/v1/templates" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  @operation:listTemplates:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/templates" on the gateway
    Then the response status is 401
    And the response matches the documented schema
