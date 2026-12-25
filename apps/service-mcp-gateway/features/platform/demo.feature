@platform
Feature: A demo of the real platform, filled through the gateway and handed over
  The service for demos creates a demo below the domain of the demos and
  fills it in the name of invented people, at the gateway's internal address.
  The demo mode is not active then, so it registers the example servers like
  any manager. It ends the filling, waits 30 seconds and hands the demo over
  to a prospect, who owns it, holds every permission and connects no system
  of their own.

  @operation:createServer:201 @operation:createServer:403 @operation:updateServer:200 @operation:updateServer:403
  @operation:updateServerCredentials:200 @operation:createConnectionAuthorization:201 @operation:callMcp:200
  Scenario: Example servers are connected during the filling, own ones are refused after the hand-over
    Given the service for demos created the demo "acme" with the invented owner "ida"
    And an MCP server "draft" with the tools "search"
    And an MCP server "tickets" with the tools "search"
    And an OAuth authorization server "atlas"
    And an MCP server "wiki" that accepts the tokens of "atlas" and has the tools "read"
    And an MCP server "own" with the tools "search"
    # The filling: everything that is off later works.
    When "ida" registered the MCP server "tickets" as "ticketsServer"
    And "ida" registered the MCP server "draft" from the template "stub-tracker" as "draftServer"
    And "ida" calls PATCH "/v1/servers/{draftServer}" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "servers", "id": "{draftServer}", "attributes": { "url": "{tickets}" } } }
      """
    Then the response status is 200
    Given "ida" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    When "ida" calls PATCH "/v1/servers/{wikiServer}/credentials" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "server-credentials", "id": "{wikiServer}", "attributes": { "oauth": { "scopes": ["read"] } } } }
      """
    Then the response status is 200
    When "ida" calls POST "/v1/connection-authorizations" on "mcp-gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 201
    Given "ida" switched observe mode of "{ticketsServer}" "on"
    And "ida" created the virtual server "support" with every tool of "{ticketsServer}"
    When "ida" calls the MCP tool "tickets__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    And the outbox holds 3 events "mcp-gateway.server.registered" of "acme"
    And the outbox of "acme" delivered everything
    # The prospect.
    Given the service for demos ended the filling of "acme"
    When the service for demos hands "acme" over to "paula" as soon as it may
    And "paula" calls POST "/v1/servers" on "mcp-gateway" with:
      """
      { "data": { "type": "servers", "attributes": { "owner": { "type": "user", "id": "{paula}" },
        "name": "Own", "url": "{own}", "prefix": "own", "credentialMode": "none" } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "feature_off_in_demo"
    When "paula" calls PATCH "/v1/servers/{ticketsServer}" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "servers", "id": "{ticketsServer}", "attributes": { "url": "{own}" } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "feature_off_in_demo"
    When "paula" calls POST "/v1/connection-authorizations" on "mcp-gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    Then the response status is 403
    And the response value "/errors/0/code" is "feature_off_in_demo"
    And the MCP server "own" received 0 requests
    # The example server goes on working, and everything about it that reaches no other system.
    When "paula" calls the MCP tool "tickets__search" at "/v1/mcp/support" on "mcp-gateway" with the arguments '{}'
    Then the event stream's last message has the value "complete" at "/result/resultType"
    When "paula" calls PATCH "/v1/servers/{ticketsServer}" on "mcp-gateway" with the header "If-Match" "*" and:
      """
      { "data": { "type": "servers", "id": "{ticketsServer}", "attributes": { "name": "Tickets of Paula" } } }
      """
    Then the response status is 200

  @operation:createServer:400 @operation:updateServer:400 @operation:createPermission:400
  Scenario: No request from the filling takes effect after the hand-over
    Given the service for demos created the demo "acme" with the invented owner "ida"
    And an MCP server "tickets" with the tools "search"
    And an MCP server "late" with the tools "search"
    And "ida" registered the MCP server "tickets" as "ticketsServer"
    And "ida" switched observe mode of "{ticketsServer}" "on"
    And "ida" created the virtual server "support" with every tool of "{ticketsServer}"
    And the outbox of "acme" delivered everything
    # Each is authenticated with a valid JWT, long before it expires. What the gateway asks the platform once the
    # body is there is refused, because the platform takes no JWT of the filling any more.
    When "ida" calls POST "/v1/servers" on the gateway, holding back the end as "registration", with the header "Idempotency-Key" "late-registration" and:
      """
      { "data": { "type": "servers", "attributes": { "owner": { "type": "user", "id": "{ida}" },
        "name": "Late", "url": "{late}", "prefix": "late", "credentialMode": "none" } } }
      """
    And "ida" calls PATCH "/v1/servers/{ticketsServer}" on the gateway, holding back the end as "url", with the header "If-Match" "*" and:
      """
      { "data": { "type": "servers", "id": "{ticketsServer}", "attributes": { "url": "{late}" } } }
      """
    And "ida" calls POST "/v1/permissions" on the gateway, holding back the end as "grant", with the header "Idempotency-Key" "late-grant" and:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{ida}" } },
        "relationships": { "server": { "data": { "type": "servers", "id": "{ticketsServer}" } } } } }
      """
    And "ida" calls the MCP tool "tickets__search" at "/v1/mcp/support", holding back the end as "call"
    Given the service for demos ended the filling of "acme"
    When the service for demos hands "acme" over to "paula" as soon as it may
    And the rest of the request "registration" arrives
    Then the response status is 400
    And the response value "/errors/0/detail" matches "invalid_grant"
    When the rest of the request "url" arrives
    Then the response status is 400
    And the response value "/errors/0/detail" matches "invalid_grant"
    When the rest of the request "grant" arrives
    Then the response status is 400
    And the response value "/errors/0/detail" matches "invalid_grant"
    When the rest of the request "call" arrives
    Then the MCP server "tickets" received no call
    And the MCP server "late" received 0 requests
    When "paula" calls GET "/v1/servers" on "mcp-gateway"
    Then the response lists 1 resource
    And the response value "/data/0/attributes/url" is "{tickets}"
    When "paula" calls GET "/v1/permissions" on "mcp-gateway"
    Then the response lists 0 resources

  Scenario: What a target answers after the end of the filling changes nothing any more
    Given the service for demos created the demo "acme" with the invented owner "ida"
    And an OAuth authorization server "atlas"
    And an MCP server "wiki" that accepts the tokens of "atlas" and answers its tool list after 2500 ms with the tools "read"
    And "ida" registered the MCP server "wiki" with the credential mode "oauth_per_person" as "wikiServer"
    And "ida" calls POST "/v1/connection-authorizations" on "mcp-gateway" with:
      """
      { "data": { "type": "connection-authorizations", "attributes": { "serverId": "{wikiServer}" } } }
      """
    And "ida" authorizes at the target system without returning to the gateway
    And an MCP server "slow" that answers its tool list after 2500 ms with the tools "search"
    When "ida" starts GET "{callbackPath}" on "mcp-gateway"
    And "ida" starts POST "/v1/servers" on "mcp-gateway" with the header "Idempotency-Key" "slow-registration" and:
      """
      { "data": { "type": "servers", "attributes": { "owner": { "type": "user", "id": "{ida}" },
        "name": "Slow", "url": "{slow}", "prefix": "slow", "credentialMode": "none" } } }
      """
    And the MCP server "slow" has received a request
    And the service for demos ended the filling of "acme"
    And the requests in the background have been answered
    Then the outbox holds 1 event "mcp-gateway.server.registered" of "acme"
    And the outbox holds 0 events "mcp-gateway.server.updated" of "acme"
    And the last tools/list request of the MCP server "wiki" carried an access token of "ida" from "atlas"
