Feature: Get the gateway settings
  The settings of the tenant's gateway, with their `ETag`. Readable with
  `mcp-gateway.manage_settings` and, for auditors, `mcp-gateway.read_audit`.
  `meta.serverApprovers` says whether only one person may approve servers,
  whose own servers would wait while a second person is asked for.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "sam" is a user of "acme"
    And "sam" holds the permission "mcp-gateway.use"
    And "sam" holds the permission "mcp-gateway.manage_settings"
    And "sam" holds the permission "platform.view_directory"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "rita" is a user of "acme"
    And "rita" holds the permission "mcp-gateway.use"
    And "rita" holds the permission "mcp-gateway.read_audit"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"

  @platform @operation:getSettings:200
  Scenario: The rule is off by default, and one approver is told as one
    # The owner of the organization holds every permission, and nobody else may approve.
    When "sam" calls GET "/v1/settings" on "mcp-gateway"
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response has the header "etag"
    And the response value "/data/type" is "settings"
    And the response value "/data/id" is "{acme}"
    And the response value "/data/attributes/isSecondApproverRequired" is "false"
    And the response value "/meta/serverApprovers" is "one"
    And the response does not contain "{alice}"

  @platform @operation:getSettings:200
  Scenario: A second approver is counted
    Given "alice" holds the permission "mcp-gateway.approve_servers"
    When "sam" calls GET "/v1/settings" on "mcp-gateway"
    Then the response status is 200
    And the response value "/meta/serverApprovers" is "several"

  @operation:getSettings:200
  Scenario: An auditor reads the settings; without the platform's directory the approvers are unknown
    When "rita" calls GET "/v1/settings" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/data/attributes/isSecondApproverRequired" is "false"
    And the response value "/meta/serverApprovers" is "unknown"

  @operation:getSettings:403
  Scenario: Approving servers does not show the settings
    Given "alice" holds the permission "mcp-gateway.approve_servers"
    When "alice" calls GET "/v1/settings" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"

  @operation:getSettings:401
  Scenario: Without a token there is no answer
    When I call GET "/v1/settings" on the gateway
    Then the response status is 401

  @operation:getSettings:404
  Scenario: A tenant without a gateway has no settings
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "gina" is a user of "globex"
    And "gina" holds the permission "mcp-gateway.use"
    And "gina" holds the permission "mcp-gateway.manage_settings"
    When "gina" calls GET "/v1/settings" on "mcp-gateway"
    Then the response status is 404
    And the response matches the documented schema
