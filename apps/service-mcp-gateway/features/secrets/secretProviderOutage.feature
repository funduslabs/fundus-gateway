Feature: A gateway whose secret provider is unreachable or missing
  A gateway that cannot reach its secret provider refuses a new reference
  and a call that needs one, and tells the client to try again later. A
  gateway without `secretProvider` accepts no secret reference, and a
  server that still holds one gets no credential.

  Scenario Outline: A reference is refused when the secret provider <situation>
    Given <gateway>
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
    And the response matches the documented schema
    And the response value "/errors/0/code" is "<code>"
    And the response value "/errors/0/detail" matches "<detail>"
    Given the credential reference of the server "vaultServer" now is "vault://secret/mcp/vault#token"
    When "alice" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response value "/error/code" is "-31004"
    And the response value "/error/data/reason" is "credential_unavailable"
    And the response value "/error/message" matches "<reason>"
    And the response value "/error/message" matches "<next step>"
    And the MCP server "vault" received no call

    @operation:callMcp:200 @operation:updateServerCredentials:422
    Examples:
      | situation           | gateway                                            | code                    | detail                      | reason                      | next step                    |
      | cannot be reached   | a gateway whose secret provider cannot be reached | credential_unavailable  | secret_provider_unavailable | secret_provider_unavailable | try again later              |
      | is not configured   | a gateway without a secret provider                | secret_provider_missing | accepts no secret reference | secret_provider_missing     | store the credential in the gateway |
