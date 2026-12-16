Feature: The gateway deletes the data of a tenant when the platform asks for it
  When an organization is deleted for good the platform delivers
  `platform.tenant.purge_due`, and when the data of the disabled gateway is
  deleted, `platform.product.purge_due`. The gateway then deletes every
  piece of the tenant's data: records, pseudonyms, tokens and the data keys
  of its stored secrets, so no backup can decrypt them any more, with one
  `mcp-gateway.tenant_data.purged`, and only then confirms the deletion to
  the platform, which deletes the tenant's relationships itself. A deletion
  that no longer runs deletes nothing, and while a deletion runs the
  tenant's requests are refused.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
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

  @operation:createGateway:409 @operation:receivePlatformEvent:204 @event:mcp-gateway.tenant_data.purged
  Scenario Outline: The deletion of <what> deletes every row of the tenant, and only its rows, before it is confirmed
    Given the product "mcp-gateway" is enabled for the organization "globex"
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
    When the platform starts the deletion of <what> of "acme" and delivers it
    Then the response status is 204
    And the gateway holds no row of "acme" but its outbox and deliveries
    And "acme" has 0 data keys
    And the gateway handled 1 delivery of "acme"
    And the outbox holds 1 event "mcp-gateway.tenant_data.purged" of "acme"
    And the platform received the confirmation of the deletion of <what> of "acme"
    When "gina" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 409
    When the platform delivers the last event again
    Then the response status is 204
    And the outbox holds 1 event "mcp-gateway.tenant_data.purged" of "acme"
    When the platform finishes the deletion of <what> of "acme"
    And the platform delivers the last event again
    Then the response status is 204
    And the gateway handled 1 delivery of "acme"
    And the outbox holds 1 event "mcp-gateway.tenant_data.purged" of "acme"

    @event:platform.tenant.purge_due
    Examples:
      | what               |
      | the tenant         |

    @event:platform.product.purge_due
    Examples:
      | what               |
      | the gateway's data |

  @operation:receivePlatformEvent:204 @event:platform.product.purge_due
  Scenario: A deletion of the gateway's data that no longer runs deletes nothing
    When the platform delivers a deletion of the gateway's data of "acme" that no longer runs
    Then the response status is 204
    And the gateway holds rows of "acme"
    And the outbox holds 0 events "mcp-gateway.tenant_data.purged" of "acme"

  @operation:listServers:200 @event:platform.tenant.purge_due
  Scenario: While another delivery deletes the tenant's data its requests are refused, and a delivery that cannot delete fails unconfirmed
    Given another delivery is deleting the data of "acme"
    When "alice" calls GET "/v1/servers" on "mcp-gateway"
    Then the response status is 503
    And the response value "/errors/0/code" is "tenant_purging"
    When the platform starts the deletion of the tenant of "acme" and delivers it
    Then the response status is 500
    And the gateway holds rows of "acme"
    And the platform awaits the confirmation of the deletion of the tenant of "acme"
