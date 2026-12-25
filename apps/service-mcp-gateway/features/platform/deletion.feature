@platform
Feature: The gateway deletes a tenant's data when the real platform's operator deletes it
  On the real platform, the operator marks a tenant for deletion or disables
  the product and, once the deletion period has passed, starts the final
  deletion. The platform then delivers `platform.tenant.purge_due` or
  `platform.product.purge_due` to the gateway, which deletes every row and
  data key of the tenant, publishes `mcp-gateway.tenant_data.purged` when
  the tenant itself lives on, and confirms the deletion with `POST /deletion-confirmations`. Only then does
  the platform delete the tenant, or the product's permissions and
  relationships. The run's platform has a deletion period of one second.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" as "wikiServer"
    And "alice" created the virtual server "wiki" with every tool of "{wikiServer}"
    And "alice" granted the permission "aliceWiki" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{wikiServer}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And "alice" calls the MCP tool "wiki__read" at "/v1/mcp/wiki" on "mcp-gateway" with the arguments '{}'
    And the outbox of "acme" delivered everything
    And "acme" has 1 data key

  @event:mcp-gateway.tenant_data.purged
  Scenario Outline: The final deletion of <what> deletes the tenant's data in the gateway before it is confirmed
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "gina" is a user of "globex"
    And "gina" holds the permission "mcp-gateway.manage_servers"
    And "gina" calls POST "/v1/gateway" on "mcp-gateway"
    And "gina" registered the MCP server "wiki" as "globexServer"
    When the operator starts the final deletion of <what> of "acme"
    Then the platform received the confirmation of the deletion of <what> of "acme"
    And the gateway holds no row of "acme" but its outbox and deliveries
    And "acme" has 0 data keys
    And the outbox holds <events> event "mcp-gateway.tenant_data.purged" of "acme"
    And the outbox of "acme" delivered everything
    And the gateway holds rows of "globex"

    @event:platform.tenant.purge_due
    Examples:
      | what               | events |
      | the tenant         | 0      |

    @event:platform.product.purge_due
    Examples:
      | what               | events |
      | the gateway's data | 1      |
