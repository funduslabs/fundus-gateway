@platform
Feature: The gateway deletes a tenant's data when the real platform's operator deletes it
  On the real platform, the operator marks a tenant for deletion or disables
  the product and, once the deletion period has passed, starts the final
  deletion. The platform then delivers `platform.tenant.purge_due` or
  `platform.product.purge_due` to the gateway, which deletes every row and
  data key of the tenant, publishes `mcp-gateway.tenant_data.purged` and
  confirms the deletion with `POST /deletion-confirmations`. Only then does
  the platform delete the tenant, or the product's permissions and
  relationships. The run's platform has a deletion period of one second.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And an MCP server "wiki" with the tools "read"
    And "alice" registered the MCP server "wiki" with the credential mode "stored_secret" as "wikiServer"
    And "alice" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": {
        "secret": "api-key-of-wiki", "injection": "authorization_bearer" } } }
      """
    And the outbox of "acme" delivered everything
    And "acme" has 1 data key

  @event:mcp-gateway.tenant_data.purged
  Scenario Outline: The final deletion of <what> deletes the tenant's data in the gateway before it is confirmed
    Given the product "mcp-gateway" is enabled for the organization "globex"
    And "gina" is a user of "globex"
    And "gina" holds the permission "mcp-gateway.manage_servers"
    And "gina" registered the MCP server "wiki" as "globexServer"
    When the operator starts the final deletion of <what> of "acme"
    Then the platform received the confirmation of the deletion of <what> of "acme"
    And the gateway holds no row of "acme" but its outbox and deliveries
    And "acme" has 0 data keys
    And the outbox holds 1 event "mcp-gateway.tenant_data.purged" of "acme"
    And the gateway holds rows of "globex"

    @event:platform.tenant.purge_due
    Examples:
      | what               |
      | the tenant         |

    @event:platform.product.purge_due
    Examples:
      | what               |
      | the gateway's data |
