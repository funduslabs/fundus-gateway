Feature: List the changes of the gateway settings
  Who changed which setting, when, and from which value to which, for
  whoever manages the settings and for auditors.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "sam" is a user of "acme"
    And "sam" holds the permission "mcp-gateway.use"
    And "sam" holds the permission "mcp-gateway.manage_settings"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "rita" is a user of "acme"
    And "rita" holds the permission "mcp-gateway.use"
    And "rita" holds the permission "mcp-gateway.read_audit"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And "sam" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": true } } }
      """
    And "sam" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": false } } }
      """

  @operation:listSettingChanges:200
  Scenario: An auditor pages through the changes, the oldest first
    When "rita" calls GET "/v1/setting-changes?sort=changedAt&page[size]=1" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists 1 resource
    And the response value "/data/0/attributes/newValue" is "true"
    And the response value "/data/0/attributes/changedBy/id" is "{sam}"
    And I remember the response value "/links/next" as "next"
    When "rita" follows the link "{next}" on "mcp-gateway"
    Then the response status is 200
    And the response lists 1 resource
    And the response value "/data/0/attributes/newValue" is "false"

  @operation:listSettingChanges:400
  Scenario: Sorting by an undeclared field is refused
    When "sam" calls GET "/v1/setting-changes?sort=setting" on "mcp-gateway"
    Then the response status is 400
    And the response matches the documented schema

  @operation:listSettingChanges:403
  Scenario: Approving servers does not show the changes
    When "alice" calls GET "/v1/setting-changes" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"

  @operation:listSettingChanges:401
  Scenario: Without a token there is no answer
    When I call GET "/v1/setting-changes" on the gateway
    Then the response status is 401
