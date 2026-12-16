Feature: Provision the tenant's gateway
  A tenant's gateway is its record and its SpiceDB object
  `mcp_gateway/gateway:<tenantId>`. Provisioning writes both, with the event
  `mcp_gateway.gateway_provisioned`, through the outbox in one tenant
  transaction: the event and the relationship write reach
  the platform after the commit, and nothing of a rolled-back transaction
  does.

  Background:
    Given the organization "acme" holds a license of "mcp-gateway"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"

  @operation:createGateway:201 @event:mcp_gateway.gateway_provisioned
  Scenario: An administrator provisions the gateway, and the platform receives its event and relationship
    Given "alice" holds the permission "mcp-gateway.manage_servers"
    When "alice" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 201
    And the response content type is "application/vnd.api+json"
    And the response has the header "etag"
    And the response value "/data/type" is "gateways"
    And the response value "/data/id" is "{acme}"
    And the response matches the documented schema
    And SpiceDB has the relationship "mcp_gateway/gateway:{acme}#tenant@tenant:{acme}"
    And the platform received the event "mcp_gateway.gateway_provisioned" with:
      """
      { "source": "fundus-mcp-gateway", "tenantId": "{acme}", "actor": { "type": "user", "id": "{alice}" }, "data": {} }
      """

  @operation:createGateway:409 @event:mcp_gateway.gateway_provisioned
  Scenario: Provisioning again rolls back its transaction, and nothing of it reaches the platform
    Given "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And the platform received the event "mcp_gateway.gateway_provisioned"
    When "alice" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 409
    And the response value "/errors/0/code" is "gateway_exists"
    And the response matches the documented schema
    And the outbox holds 1 event "mcp_gateway.gateway_provisioned" of "acme"
    And the outbox holds 1 relationship write of "acme"
    And the outbox of "acme" delivered everything
    And the platform received the event "mcp_gateway.gateway_provisioned" once

  @operation:createGateway:201 @event:mcp_gateway.gateway_provisioned
  Scenario: A service account with the permission provisions the gateway
    Given "robot" is a service account of "acme"
    And "robot" holds the permission "mcp-gateway.use"
    And "robot" holds the permission "mcp-gateway.manage_servers"
    When "robot" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 201
    And the platform received the event "mcp_gateway.gateway_provisioned" with:
      """
      { "actor": { "type": "service_account", "id": "{robot}" } }
      """

  @operation:createGateway:403
  Scenario: Without manage_servers the gateway is not provisioned
    When "alice" calls POST "/v1/gateway" on "mcp-gateway"
    Then the response status is 403
    And the response value "/errors/0/code" is "permission_missing"
    And the response matches the documented schema
    And the outbox holds 0 events "mcp_gateway.gateway_provisioned" of "acme"
    And the outbox holds 0 relationship writes of "acme"
    And SpiceDB has no relationship "mcp_gateway/gateway:{acme}#tenant@tenant:{acme}"

  @operation:createGateway:401
  Scenario: Without a product JWT the gateway answers 401
    When I call POST "/v1/gateway" on the gateway
    Then the response status is 401
    And the response value "/errors/0/code" is "unauthenticated"
    And the response matches the documented schema
