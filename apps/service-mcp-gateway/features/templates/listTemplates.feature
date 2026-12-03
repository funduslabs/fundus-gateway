Feature: List the catalog templates
  Catalog templates let the platform team register a vendor's MCP server
  without researching it: the URL with its tenant-specific parts, the
  credential mode and OAuth setup, recommended permissions and
  descriptions in English and German (ADR 0010). They ship with the
  gateway or come from files of its configuration, as the test templates
  do, and are the same for every tenant.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp_gateway.use"
    And "alice" holds the permission "mcp_gateway.manage_servers"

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

  Scenario: Reading templates needs the permission to manage servers
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp_gateway.use"
    And "dave" holds the permission "mcp_gateway.approve_servers"
    When "dave" calls GET "/v1/templates" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/templates" on the gateway
    Then the response status is 401
    And the response matches the documented schema
