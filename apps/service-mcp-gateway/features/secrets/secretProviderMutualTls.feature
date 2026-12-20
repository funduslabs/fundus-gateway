Feature: The secret provider inside an installation with mutual TLS
  In an installation with mutual TLS between its services, the secret
  provider answers no request without a client certificate of the
  installation's internal authority. With `http.tls` the gateway calls an
  `https` secret provider over mutual TLS and presents the same certificate
  as to the platform.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And a gateway that serves mutual TLS and reaches the platform and the secret provider at their internal addresses
    And requests to the gateway present a client certificate of the internal authority
    And "alice" calls POST "/api/mcp-gateway/v1/gateway" on the gateway directly
    And an MCP server "vault" with the tools "read"
    And "alice" registered the MCP server "vault" with the credential mode "secret_reference" on the gateway directly as "vaultServer"
    And "alice" calls GET "/api/mcp-gateway/v1/servers/{vaultServer}/credentials" on the gateway directly
    And I remember the response header "etag" as "vaultEtag"

  @operation:updateServerCredentials:200
  Scenario: A reference is resolved at the secret provider with the gateway's client certificate
    When "alice" calls PATCH "/api/mcp-gateway/v1/servers/{vaultServer}/credentials" on the gateway directly with the header "If-Match" "{vaultEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 200
    And the secret provider's internal address was called for "/secret-resolutions" with the client certificate "mcp-gateway"
    And the secret provider resolved "vault://secret/mcp/vault#token" for "acme"
    And the gateway's log does not contain "token-of-vault"
