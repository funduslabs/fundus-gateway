Feature: Change the gateway settings
  Only `mcp-gateway.manage_settings` changes the rule that a server needs a
  second person; no other permission of the gateway includes it, so an
  approver cannot switch it off for their own server. Every change is
  recorded with who, when, the old and the new value.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "sam" is a user of "acme"
    And "sam" holds the permission "mcp-gateway.use"
    And "sam" holds the permission "mcp-gateway.manage_settings"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" holds the permission "mcp-gateway.read_audit"
    And "alice" holds the permission "mcp-gateway.use_kill_switch"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And "sam" calls GET "/v1/settings" on "mcp-gateway"
    And I remember the response header "etag" as "etag"

  @smoke @operation:updateSettings:200 @operation:listSettingChanges:200 @event:mcp-gateway.settings.changed
  Scenario: The change is written, recorded and emitted with the old and the new value
    When "sam" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "{etag}" and:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": true } } }
      """
    Then the response status is 200
    And the response content type is "application/vnd.api+json"
    And the response matches the documented schema
    And the response value "/data/attributes/isSecondApproverRequired" is "true"
    And I remember the response header "etag" as "newEtag"
    And the value "newEtag" differs from the value "etag"
    And the platform received the event "mcp-gateway.settings.changed" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "user", "id": "{sam}" },
        "data": { "changes": { "isSecondApproverRequired": { "from": false, "to": true } } } }
      """
    When "sam" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "{newEtag}" and:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": false } } }
      """
    Then the response status is 200
    When "sam" calls GET "/v1/setting-changes" on "mcp-gateway"
    Then the response status is 200
    And the response matches the documented schema
    And the response lists 2 resources
    And the response value "/data/0/attributes/setting" is "isSecondApproverRequired"
    And the response value "/data/0/attributes/previousValue" is "true"
    And the response value "/data/0/attributes/newValue" is "false"
    And the response value "/data/1/attributes/previousValue" is "false"
    And the response value "/data/1/attributes/newValue" is "true"
    And the response value "/data/1/attributes/changedBy/type" is "user"
    And the response value "/data/1/attributes/changedBy/id" is "{sam}"
    And the response has the value "/data/1/attributes/changedAt"

  @operation:updateSettings:200
  Scenario: The current value changes and records nothing
    When "sam" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "{etag}" and:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": false } } }
      """
    Then the response status is 200
    And the response header "etag" is "{etag}"
    When "sam" calls GET "/v1/setting-changes" on "mcp-gateway"
    Then the response lists 0 resources
    And the platform received no event "mcp-gateway.settings.changed"

  @smoke @operation:updateSettings:403
  Scenario: Every other administrative permission together does not change the rule
    When "alice" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "{etag}" and:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": true } } }
      """
    Then the response status is 403
    And the response matches the documented schema
    And the response value "/errors/0/code" is "permission_missing"
    When "sam" calls GET "/v1/settings" on "mcp-gateway"
    Then the response value "/data/attributes/isSecondApproverRequired" is "false"

  @operation:updateSettings:412
  Scenario: A change based on an old version is refused
    When "sam" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "{etag}" and:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": true } } }
      """
    When "sam" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "{etag}" and:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": false } } }
      """
    Then the response status is 412
    And the response matches the documented schema

  @operation:updateSettings:428
  Scenario: A change without If-Match is refused
    When "sam" calls PATCH "/v1/settings" on "mcp-gateway" with:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": true } } }
      """
    Then the response status is 428

  @operation:updateSettings:400
  Scenario: A value of another type is refused
    When "sam" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "{etag}" and:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": "yes" } } }
      """
    Then the response status is 400
    And the response matches the documented schema

  @operation:updateSettings:422
  Scenario: The settings of another tenant are refused
    When "sam" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "{etag}" and:
      """
      { "data": { "type": "settings", "id": "0193a000-0000-7000-8000-000000000011", "attributes": { "isSecondApproverRequired": true } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "validation_failed"

  @operation:updateSettings:401
  Scenario: Without a token nothing changes
    When I call PATCH "/v1/settings" on the gateway
    Then the response status is 401

  @operation:getSettings:200
  Scenario: The rule applies to its tenant only
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "gina" is a user of "globex"
    And "gina" holds the permission "mcp-gateway.use"
    And "gina" holds the permission "mcp-gateway.manage_servers"
    And "gina" holds the permission "mcp-gateway.approve_servers"
    And "gina" holds the permission "mcp-gateway.manage_settings"
    And "gina" calls POST "/v1/gateway" on "mcp-gateway"
    When "sam" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "{etag}" and:
      """
      { "data": { "type": "settings", "id": "{acme}", "attributes": { "isSecondApproverRequired": true } } }
      """
    Then the response status is 200
    When "gina" calls GET "/v1/settings" on "mcp-gateway"
    Then the response value "/data/attributes/isSecondApproverRequired" is "false"
    When "gina" calls GET "/v1/setting-changes" on "mcp-gateway"
    Then the response lists 0 resources
    Given an MCP server "crm" with the tools "search"
    When "gina" registered the MCP server "crm" as "server"
    Then the response value "/data/attributes/status" is "approved"

  @operation:updateSettings:404
  Scenario: A tenant without a gateway has no settings to change
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "gina" is a user of "globex"
    And "gina" holds the permission "mcp-gateway.use"
    And "gina" holds the permission "mcp-gateway.manage_settings"
    When "gina" calls PATCH "/v1/settings" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "settings", "id": "{globex}", "attributes": { "isSecondApproverRequired": true } } }
      """
    Then the response status is 404
    And the response matches the documented schema
