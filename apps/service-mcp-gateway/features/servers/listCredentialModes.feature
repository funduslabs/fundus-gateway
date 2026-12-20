Feature: List the credential modes
  The console offers the credential modes the installation can serve when a
  server is registered. A gateway without a secret provider accepts no
  secret reference, so it leaves out `secret_reference`.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"

  @operation:listCredentialModes:200
  Scenario: A gateway with a secret provider offers every credential mode
    When "alice" calls GET "/v1/credential-modes" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response lists the resources "none, secret_reference, stored_secret, oauth_per_person" in this order
    And the response value "/data/0/type" is "credential-modes"

  @operation:listCredentialModes:200
  Scenario: A gateway without a secret provider does not offer secret references
    Given a gateway without a secret provider
    When "alice" calls GET "/v1/credential-modes" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists the resources "none, stored_secret, oauth_per_person" in this order

  @operation:listCredentialModes:200
  Scenario: The credential modes are read page by page
    When "alice" calls GET "/v1/credential-modes?page[size]=2" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "none, secret_reference" in this order
    And I remember the response value "/links/next" as "next"
    When "alice" follows the link "{next}" on "mcp-gateway"
    Then the response status is 200
    And the response lists the resources "stored_secret, oauth_per_person" in this order

  @operation:listCredentialModes:400
  Scenario: A page size above 200 is refused
    When "alice" calls GET "/v1/credential-modes?page[size]=201" on "mcp-gateway"
    Then the response status is 400
    And the response matches the documented schema

  @operation:listCredentialModes:403
  Scenario: Reading the credential modes needs the permission to manage servers
    Given "dave" is a user of "acme"
    And "dave" holds the permission "mcp-gateway.use"
    When "dave" calls GET "/v1/credential-modes" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema

  @operation:listCredentialModes:401
  Scenario: Without a product JWT the gateway answers 401
    When I call GET "/v1/credential-modes" on the gateway
    Then the response status is 401
    And the response matches the documented schema
