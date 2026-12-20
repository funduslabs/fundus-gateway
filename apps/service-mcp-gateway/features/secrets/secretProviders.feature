Feature: Server credentials from the secret provider
  A gateway with `secretProvider` in its configuration resolves the
  `vault://` references of server credentials through the provider's HTTP
  contract, for each upstream request, with its own token for the tenant of
  the server; the provider takes the tenant from that token. A credential
  the gateway cannot get refuses the call with the provider's code and the
  next step.

  Background:
    Given the product "mcp-gateway" is enabled for the organization "acme"
    And "alice" is a user of "acme"
    And "alice" holds the permission "mcp-gateway.use"
    And "alice" holds the permission "mcp-gateway.manage_servers"
    And "alice" holds the permission "mcp-gateway.approve_servers"
    And "bob" is a user of "acme"
    And "bob" holds the permission "mcp-gateway.use"
    And "alice" calls POST "/v1/gateway" on "mcp-gateway"
    And an MCP server "vault" with the tools "read"
    And "alice" registered the MCP server "vault" with the credential mode "secret_reference" as "vaultServer"
    And "alice" calls GET "/v1/servers/{vaultServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "vaultRead"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": {
        "name": "Secrets desk", "slug": "secrets",
        "tools": [ { "toolId": "{vaultRead}" } ] } } }
      """
    And "alice" granted the permission "bobRead" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{vaultRead}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And "alice" calls GET "/v1/servers/{vaultServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "vaultEtag"

  @operation:callMcp:200
  Scenario: The upstream server receives the secret the provider resolved for the tenant
    Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    And the response status is 200
    When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "complete" at "/result/resultType"
    And the last call to the MCP server "vault" has the header "Authorization" "Bearer token-of-vault"
    And the secret provider resolved "vault://secret/mcp/vault#token" for "acme"
    And the gateway's log does not contain "token-of-vault"
    And no response of the scenario contains "token-of-vault"
    And no event or message of the outbox contains "token-of-vault"

  @operation:updateServerCredentials:422
  Scenario: A reference the provider does not know is refused with the provider's code
    When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "vault://secret/mcp/unknown#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 422
    And the response matches the documented schema
    And the response value "/errors/0/code" is "credential_unavailable"
    And the response value "/errors/0/detail" matches "secret_not_found"
    And the MCP server "vault" received no call

  @operation:callMcp:200
  Scenario: A credential the provider no longer holds is refused with the next step
    Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    And the response status is 200
    And the secret provider no longer holds "vault://secret/mcp/vault#token" for "acme"
    When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/error/code" is "-31004"
    And the response value "/error/data/reason" is "credential_unavailable"
    And the response value "/error/message" matches "secret_not_found"
    And the response value "/error/message" matches "check the server's credential configuration"
    And the MCP server "vault" received no call
