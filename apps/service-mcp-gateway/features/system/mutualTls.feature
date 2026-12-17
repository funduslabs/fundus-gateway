Feature: Mutual TLS inside the installation
  The platform and `service-gateway` reach every product over mutual TLS
  only. With `http.tls` the gateway serves only HTTPS, with its certificate
  of the installation's internal authority, and answers no request without a
  client certificate of that authority, except its health checks, which the
  kubelet probes without one, and the platform's deliveries of its events,
  which are signed. With `platform.internalUrl` it calls the platform at its
  internal address and presents the same certificate there. For the caller
  of a request it calls with a JWT from the token exchange, never with the
  JWT it received.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And a gateway that serves mutual TLS and reaches the platform at its internal address

  @operation:getLiveness:200
  Scenario: The health checks answer without a client certificate
    Given requests to the gateway present no client certificate
    When I call GET "/health/live" on the gateway
    Then the response status is 200
    And the response value "/status" is "pass"

  Scenario: A request without a client certificate is refused
    Given requests to the gateway present no client certificate
    When "alice" calls GET "/api/mcp-gateway/v1/me" on the gateway directly
    Then the response status is 403
    And the response value "/errors/0/code" is "forbidden"

  Scenario: A client certificate of another authority is refused
    Given requests to the gateway present a client certificate of another authority
    When "alice" calls GET "/api/mcp-gateway/v1/me" on the gateway directly
    Then the response status is 403
    And the response value "/errors/0/code" is "forbidden"

  @operation:getMe:200
  Scenario: A client certificate of the internal authority is served, with the platform at its internal address
    Given requests to the gateway present a client certificate of the internal authority
    When "alice" calls GET "/api/mcp-gateway/v1/me" on the gateway directly
    Then the response status is 200
    And the response value "/data/id" is "{alice}"
    And the platform's internal address was called for "/api/platform/v1/auth/oauth/jwks" with the client certificate "mcp-gateway"

  @operation:listCatalogVirtualServers:200
  Scenario: The gateway calls the platform for the caller with an exchanged JWT, never with the one it received
    Given requests to the gateway present a client certificate of the internal authority
    When "alice" calls GET "/api/mcp-gateway/v1/catalog/virtual-servers" on the gateway directly
    Then the response status is 200
    And the platform's internal address exchanged the JWT the gateway received and never got it as a bearer token

  @operation:receivePlatformEvent:204 @event:platform.user.deactivated
  Scenario: The platform's signed deliveries need no client certificate
    Given requests to the gateway present no client certificate
    When the platform delivers "platform.user.deactivated" for "alice"
    Then the response status is 204

  Scenario: Plain HTTP is not served
    When I call GET "/health/live" on the gateway over plain HTTP
    Then no HTTP response came back
