Feature: A secret provider the gateway cannot reach
  The readiness check reports each configured secret provider: Vault
  answers its health endpoint unsealed, every Azure Key Vault answers at
  all. A credential of a provider that is down refuses the call
  and tells the client to try again later.

  @operation:getReadiness:200
  Scenario: The gateway is ready when Vault and Azure Key Vault answer
    Given a gateway with the Vault and Azure Key Vault providers
    When I call GET "/api/mcp-gateway/v1/health/ready" on the gateway
    Then the response status is 200
    And the response value "/data/attributes/checks/vault:connection/0/status" is "pass"
    And the response value "/data/attributes/checks/azure-key-vault:connection/0/status" is "pass"
    And the response matches the documented schema

  Scenario Outline: The gateway is not ready without a secret provider
    Given a gateway with the Vault and Azure Key Vault providers that cannot reach "<provider>"
    When I call GET "/api/mcp-gateway/v1/health/ready" on the gateway
    Then the response status is 503
    And the response value "/errors/0/code" is "unavailable"
    And the response value "/meta/checks/<failing>:connection/0/status" is "fail"
    And the response value "/meta/checks/<passing>:connection/0/status" is "pass"
    And the response value "/meta/checks/postgres:connection/0/status" is "pass"
    And the response matches the documented schema

    @operation:getReadiness:503
    Examples:
      | provider        | failing         | passing         |
      | Vault           | vault           | azure-key-vault |
      | Azure Key Vault | azure-key-vault | vault           |

  @operation:callMcp:200 @operation:updateServerCredentials:422
  Scenario: A call whose vault is down is refused with the next step
    Given a gateway with the Vault and Azure Key Vault providers that cannot reach "Vault"
    And the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "vault" with the tools "read"
    And "alice" registered the MCP server "vault" with the credential mode "secret_reference" as "vaultServer"
    And "alice" calls GET "/v1/servers/{vaultServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "vaultRead"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": {
        "name": "Secrets desk", "slug": "secrets", "tools": [ { "toolId": "{vaultRead}" } ] } } }
      """
    And "alice" granted the permission "aliceRead" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{alice}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{vaultRead}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And "alice" calls GET "/v1/servers/{vaultServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "vaultEtag"
    When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/detail" matches "secret_provider_unavailable"
    Given the credential reference of the server "vaultServer" now is "vault://secret/mcp/vault#token"
    When "alice" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response value "/error/code" is "-31004"
    And the response value "/error/message" matches "secret_provider_unavailable"
    And the response value "/error/message" matches "try again later"
    And the MCP server "vault" received no call
