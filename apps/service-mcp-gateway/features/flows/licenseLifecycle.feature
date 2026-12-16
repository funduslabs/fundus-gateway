Feature: The gateway follows the license of a tenant
  When a tenant's license expires, the platform refuses the tenant's
  requests and tells the gateway (`license.expired`); the gateway stops the
  tenant's background work, its definition checks, and deletes nothing.
  Renewing restarts them. Once the platform's retention has passed it
  delivers `license.data_purge_due`; the gateway asks the platform for the
  license and, only if it still gives no access and names the same
  `dataRetainedUntil`, deletes every piece of the tenant's data: records,
  pseudonyms, tokens and its relationships in SpiceDB, with one
  `mcp-gateway.tenant_data.purged`. The data keys of the tenant's stored
  secrets go with its data, so no backup can decrypt them any more.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "jira" with the tools "search"
    And "alice" registered the MCP server "jira" as "jiraServer"
    And "alice" created the virtual server "support" with every tool of "{jiraServer}"
    And "alice" granted the permission "bobJira" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{jiraServer}" } } } } }
      """
    And "bob" calls the MCP tool "jira__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    And the outbox of "acme" delivered everything

  @operation:receivePlatformEvent:204 @event:license.activated @event:license.expired
  @event:mcp-gateway.background_work.paused @event:mcp-gateway.background_work.resumed
  Scenario: An expired license stops the definition checks and a renewal restarts them
    Given the license of "acme" is now expired
    When the platform delivers "license.expired" for the license of "acme"
    Then the response status is 204
    And the definition checks of "acme" are paused
    And the platform received the event "mcp_gateway.background_work_paused" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "system" }, "data": {} }
      """
    And the gateway holds rows of "acme"
    Given the license of "acme" is now active
    When the platform delivers "license.activated" for the license of "acme"
    Then the response status is 204
    And the definition checks of "acme" are running
    And the platform received the event "mcp_gateway.background_work_resumed"

  @operation:receivePlatformEvent:204 @event:license.expired
  Scenario: A late license.expired after a renewal stops nothing
    When the platform delivers "license.expired" for the license of "acme"
    Then the response status is 204
    And the definition checks of "acme" are running
    And the outbox holds 0 events "mcp-gateway.background_work.paused" of "acme"

  @operation:createGateway:409 @operation:receivePlatformEvent:204 @event:license.data_purge_due
  @event:mcp-gateway.tenant_data.purged
  Scenario: The data of a tenant is purged once the platform says it is due, and only its data
    Given the organization "globex" holds a license of "mcp-gateway"
    And "gina" is a user of "globex"
    And "gina" holds the permission "mcp-gateway.use"
    And "gina" holds the permission "mcp-gateway.manage_servers"
    And "gina" calls POST "/v1/gateway" on "mcp-gateway"
    And the response status is 201
    And the outbox of "globex" delivered everything
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "stored_secret" as "wikiServer"
    And "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": {
        "secret": "api-key-of-wiki", "injection": "authorization_bearer" } } }
      """
    And "acme" has 1 data key
    And the license of "acme" is now expired
    When the platform delivers "license.data_purge_due" for the license of "acme"
    Then the response status is 204
    And the gateway holds no row of "acme" but its outbox and deliveries
    And "acme" has 0 data keys
    And the gateway handled 1 delivery of "acme"
    And SpiceDB has the relationship "mcp_gateway/gateway:{globex}#tenant@tenant:{globex}"
    When "gina" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 409
    And the outbox holds 1 event "mcp-gateway.tenant_data.purged" of "acme"
    And the platform received the event "mcp_gateway.tenant_data_purged" with:
      """
      { "tenantId": "{acme}", "actor": { "type": "system" } }
      """
    And the outbox of "acme" delivered everything
    And SpiceDB has no relationship "mcp_gateway/server:{jiraServer}#tool_grantee@user:{bob}"
    And SpiceDB has no relationship "mcp_gateway/gateway:{acme}#tenant@tenant:{acme}"
    When the platform delivers the last event again
    Then the response status is 204
    And the outbox holds 1 event "mcp-gateway.tenant_data.purged" of "acme"

  @operation:receivePlatformEvent:204 @event:license.data_purge_due
  Scenario: A purge is refused while the license gives access again
    Given the license of "acme" is now expired
    And I remember the data retention of the license of "acme" as "retainedUntil"
    And the license of "acme" is now active
    When the platform delivers "license.data_purge_due" for the license of "acme" with the data:
      """
      { "dataRetainedUntil": "{retainedUntil}" }
      """
    Then the response status is 204
    And the gateway holds rows of "acme"
    And the outbox holds 0 events "mcp-gateway.tenant_data.purged" of "acme"

  @operation:receivePlatformEvent:204 @event:license.data_purge_due
  Scenario: An event of an earlier expiry purges nothing
    Given the license of "acme" is now expired
    When the platform delivers "license.data_purge_due" for the license of "acme" with the data:
      """
      { "dataRetainedUntil": "2026-01-01T00:00:00.000Z" }
      """
    Then the response status is 204
    And the gateway holds rows of "acme"
    And the outbox holds 0 events "mcp-gateway.tenant_data.purged" of "acme"
