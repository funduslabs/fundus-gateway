@platform
Feature: Tenants below the domain of the demos use the gateway like every other
  The run's platform has its demos below a domain of their own, beside that
  of its other tenants, which the other features of this folder use. The
  gateway knows both (`platform.demos.baseUrl`): it calls the platform for a
  tenant directly below either, and for no other.

  @operation:callMcp:200 @operation:createConnectionAuthorization:201 @operation:getClientSetup:200
  @event:platform.tenant.purge_due
  Scenario: A demo is filled, used through an AI client and deleted on its own domain
    Given the service for demos created the demo "acme" with the invented owner "ida"
    And an MCP server "tickets" with the tools "search"
    And "ida" registered the MCP server "tickets" as "ticketsServer"
    And "ida" switched observe mode of "{ticketsServer}" "on"
    And "ida" created the virtual server "support" with every tool of "{ticketsServer}"
    And I remember the response value "/data/id" as "support"
    And an OAuth authorization server "atlas"
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And "ida" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    When "ida" calls POST "/v1/connection-authorizations" on "mcp-gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 201
    And the authorization URL returns to the address of "acme"
    When "ida" calls the MCP tool "tickets__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    # The platform took the events and relationship changes of the demo.
    And the outbox holds 2 events "mcp-gateway.server.registered" of "acme"
    And the outbox of "acme" delivered everything
    Given the service for demos ended the filling of "acme"
    When the service for demos hands "acme" over to "paula" as soon as it may
    And "paula" calls the MCP tool "tickets__search" at "/v1/mcp/support" on "mcp-gateway" through the application "desktop" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    When "paula" calls GET "/v1/catalog/virtual-servers/{support}/client-setup" on "mcp-gateway"
    Then the response status is 200
    And the response value "/data/attributes/mcpUrl" is "{acmeOrigin}/api/mcp-gateway/v1/mcp/support"
    When the operator starts the final deletion of the tenant of "acme"
    Then the platform received the confirmation of the deletion of the tenant of "acme"
    And the gateway holds no row of "acme" but its outbox and deliveries
    And the outbox holds no message of "acme"

  @operation:getMe:200 @operation:getMe:401
  Scenario: A JWT of a tenant on one domain does not work at the address of a tenant on the other
    Given the service for demos created the demo "acme" with the invented owner "ida"
    And the product "mcp-gateway" is enabled for the organization "globex"
    And "robot" is a service account of "globex"
    And "robot" holds the permission "mcp-gateway.use"
    When the service for demos sends the JWT of "ida" for GET "/api/mcp-gateway/v1/me" to the gateway through the address "{acmeOrigin}"
    Then the response status is 200
    When the service for demos sends the JWT of "ida" for GET "/api/mcp-gateway/v1/me" to the gateway through the address "{globexOrigin}"
    Then the response status is 401
    When the service for demos sends the JWT of "ida" for GET "/api/mcp-gateway/v1/me" to the gateway through the address "https://evil-demos.test"
    Then the response status is 401
    When "robot" calls GET "/v1/me" on "mcp-gateway"
    Then the response status is 200
    When "robot" calls GET "/v1/me" on "mcp-gateway" at the address of "acme"
    Then the response status is 401

  @operation:createServer:401
  Scenario Outline: A tenant below no domain of the installation gets no call of the gateway to the platform (<case>)
    Given the product "mcp-gateway" is enabled for the organization "globex" at the address "<address>"
    And "gina" is a user of "globex"
    And "gina" holds the permission "mcp-gateway.use"
    And "gina" holds the permission "mcp-gateway.manage_servers"
    And an MCP server "own" with the tools "search"
    When "gina" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": { "owner": { "type": "user", "id": "{gina}" },
        "name": "Own", "url": "{own}", "prefix": "own", "credentialMode": "none" } } }
      """
    Then the response status is 401
    And the MCP server "own" received 0 requests

    Examples:
      | case                              | address             |
      | a name that only ends alike       | shop.evil-demos.test |
      | a level deeper on the first domain | shop.deep.fundus.test |
