Feature: The gateway's background work follows the state of the tenant
  While an organization is suspended or marked for deletion, or the gateway
  is disabled for it, the platform refuses its requests and tells the
  gateway (`platform.tenant.updated`, `platform.product.disabled`); the
  gateway pauses the organization's background work, its definition checks,
  and deletes nothing. Once the organization is active and the gateway
  enabled again, the checks resume. The events may arrive in any order: an
  event older than the one the gateway already followed changes nothing.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And the outbox of "acme" delivered everything

  @operation:receivePlatformEvent:204 @event:platform.tenant.updated
  Scenario Outline: A <status> organization's definition checks pause, and resume once it is active again
    When the platform delivers "platform.tenant.updated" of "acme" with the data:
      """
      { "tenantId": "{acme}", "changed": ["status"], "status": "<status>" }
      """
    Then the response status is 204
    And the definition checks of "acme" are paused
    And the gateway holds rows of "acme"
    And the gateway handled 1 delivery of "acme"
    When the platform delivers "platform.tenant.updated" of "acme" with the data:
      """
      { "tenantId": "{acme}", "changed": ["status"], "status": "active" }
      """
    Then the response status is 204
    And the definition checks of "acme" are running

    Examples:
      | status       |
      | suspended    |
      | deletion_due |

  @operation:receivePlatformEvent:204 @event:platform.product.disabled @event:platform.product.enabled
  Scenario: Disabling the gateway pauses the definition checks and enabling it resumes them
    When the platform delivers "platform.product.disabled" of "acme" with the data:
      """
      { "productId": "mcp-gateway" }
      """
    Then the response status is 204
    And the definition checks of "acme" are paused
    And the gateway holds rows of "acme"
    When the platform delivers "platform.product.enabled" of "acme" with the data:
      """
      { "productId": "mcp-gateway" }
      """
    Then the response status is 204
    And the definition checks of "acme" are running

  @operation:receivePlatformEvent:204 @event:platform.product.disabled
  Scenario: Disabling another product changes nothing
    When the platform delivers "platform.product.disabled" of "acme" with the data:
      """
      { "productId": "x-invoices" }
      """
    Then the response status is 204
    And the definition checks of "acme" are running
    And the gateway handled 0 deliveries of "acme"

  @operation:receivePlatformEvent:204 @event:platform.tenant.updated @event:platform.product.disabled
  @event:platform.product.enabled
  Scenario: The checks resume only once the organization is active and the gateway enabled
    When the platform delivers "platform.product.disabled" of "acme" with the data:
      """
      { "productId": "mcp-gateway" }
      """
    And the platform delivers "platform.tenant.updated" of "acme" with the data:
      """
      { "tenantId": "{acme}", "changed": ["status"], "status": "suspended" }
      """
    And the platform delivers "platform.tenant.updated" of "acme" with the data:
      """
      { "tenantId": "{acme}", "changed": ["status"], "status": "active" }
      """
    Then the definition checks of "acme" are paused
    When the platform delivers "platform.product.enabled" of "acme" with the data:
      """
      { "productId": "mcp-gateway" }
      """
    Then the definition checks of "acme" are running

  @operation:receivePlatformEvent:204 @event:platform.tenant.updated
  Scenario: A suspension that arrives after a later reactivation changes nothing
    When the platform delivers "platform.tenant.updated" of "acme" with the data:
      """
      { "tenantId": "{acme}", "changed": ["status"], "status": "active" }
      """
    And the platform delivers "platform.tenant.updated" of "acme" that occurred 5 minutes ago with the data:
      """
      { "tenantId": "{acme}", "changed": ["status"], "status": "suspended" }
      """
    Then the response status is 204
    And the definition checks of "acme" are running
    And the gateway handled 2 deliveries of "acme"

  @operation:receivePlatformEvent:204 @operation:createServer:201 @event:platform.tenant.updated
  Scenario: A server registered while the checks are paused is paused too
    When the platform delivers "platform.tenant.updated" of "acme" with the data:
      """
      { "tenantId": "{acme}", "changed": ["status"], "status": "suspended" }
      """
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    Then the definition checks of "acme" are paused

  @operation:receivePlatformEvent:204 @event:platform.tenant.updated
  Scenario: Another organization's checks keep running
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "gina" is a user of "globex"
    And "gina" holds the permission "mcp-gateway.use"
    And "gina" holds the permission "mcp-gateway.manage_servers"
    And "gina" holds the permission "mcp-gateway.approve_servers"
    And "gina" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "wiki" with the tools "read"
    And "gina" registered the MCP server "wiki" as "wikiServer"
    When the platform delivers "platform.tenant.updated" of "acme" with the data:
      """
      { "tenantId": "{acme}", "changed": ["status"], "status": "suspended" }
      """
    Then the definition checks of "acme" are paused
    And the definition checks of "globex" are running
