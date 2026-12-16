Feature: Server credentials from HashiCorp Vault and Azure Key Vault
  A gateway with the Vault and Azure Key Vault providers in `secrets` of
  its configuration resolves `vault://` references through Vault (an
  AppRole login, the KV mount `secret`) and `azkv://` references through
  Azure Key Vault (a client secret login; a local HTTP stub in the
  tests), and issues a dynamic secret of Vault's database engine for every
  upstream operation of a `dynamic_secret` server: renewed while the
  operation runs, revoked when it is over. A login of the
  database role lives 2 s unless renewed; upstream calls time out after
  10 s on this gateway. A credential the gateway cannot get refuses the
  call with the provider's code and the next step.

  Background:
    Given a gateway with the Vault and Azure Key Vault providers
    And the product "mcp-gateway" is enabled for the organization "acme"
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
    And an MCP server "db" with the tools "query"
    And "alice" registered the MCP server "db" with the credential mode "dynamic_secret" as "dbServer"
    And "alice" calls GET "/v1/servers/{dbServer}/tools" on "mcp-gateway"
    And I remember the response value "/data/0/id" as "dbQuery"
    And "alice" calls POST "/v1/virtual-servers" on "mcp-gateway" with:
      """
      { "data": { "type": "virtual-servers", "attributes": {
        "name": "Secrets desk", "slug": "secrets",
        "tools": [ { "toolId": "{vaultRead}" }, { "toolId": "{dbQuery}" } ] } } }
      """
    And "alice" granted the permission "bobRead" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{vaultRead}" } } } } }
      """
    And "alice" granted the permission "bobQuery" with:
      """
      { "data": { "type": "permissions",
        "attributes": { "access": "tools", "subject": { "type": "user", "id": "{bob}" } },
        "relationships": { "tool": { "data": { "type": "tools", "id": "{dbQuery}" } } } } }
      """
    And the outbox of "acme" delivered everything
    And "alice" calls GET "/v1/servers/{vaultServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "vaultEtag"
    And "alice" calls GET "/v1/servers/{dbServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "dbEtag"

  @operation:callMcp:200
  Scenario: The upstream server receives the secret from Vault KV
    Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    And the response status is 200
    When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "complete" at "/result/resultType"
    And the last call to the MCP server "vault" has the header "Authorization" "Bearer kv-token-of-vault"
    And the gateway's log does not contain "kv-token-of-vault"
    And no response of the scenario contains "kv-token-of-vault"
    And no event or message of the outbox contains "kv-token-of-vault"

  @operation:callMcp:200
  Scenario: The upstream server receives the secret from Azure Key Vault
    Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "azkv://fundus-test/vault-token", "injection": "header", "headerName": "X-API-Key" } } }
      """
    And the response status is 200
    When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "complete" at "/result/resultType"
    And the last call to the MCP server "vault" has the header "X-API-Key" "azkv-token-of-vault"
    And the gateway's log does not contain "azkv-token-of-vault"
    And no response of the scenario contains "azkv-token-of-vault"

  @operation:callMcp:200
  Scenario: A dynamic secret is issued for the call, renewed while it runs and revoked after it
    Given "alice" calls PATCH "/v1/servers/{dbServer}/credentials" on "mcp-gateway" with the header "If-Match" "{dbEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{dbServer}", "attributes": {
        "reference": "vault://database/creds/vault#password", "injection": "authorization_bearer" } } }
      """
    And the response status is 200
    And the MCP server "db" answers a call of "query" with:
      """
      { "delayMs": 4000 }
      """
    When "bob" starts calling the MCP tool "db__query" at "/v1/mcp/secrets" on "mcp-gateway"
    And the MCP server "db" has received a call
    Then the credential of the last call to the MCP server "db" logs in to PostgreSQL
    When 3000 ms have passed
    Then the credential of the last call to the MCP server "db" still logs in to PostgreSQL
    When the call in the background has been answered
    Then the PostgreSQL login of that credential is dropped
    And Vault holds no lease of "database/creds/vault"

  @operation:callMcp:200
  Scenario: A dynamic secret is revoked when the upstream server fails the call
    Given "alice" calls PATCH "/v1/servers/{dbServer}/credentials" on "mcp-gateway" with the header "If-Match" "{dbEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{dbServer}", "attributes": {
        "reference": "vault://database/creds/vault#password", "injection": "authorization_bearer" } } }
      """
    And the response status is 200
    And the MCP server "db" answers a call of "query" with:
      """
      { "status": 500 }
      """
    When "bob" calls the MCP tool "db__query" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the event stream's last message has the value "-31005" at "/error/code"
    And no PostgreSQL login accepts the credential of the last call to the MCP server "db"

  @operation:updateServerCredentials:422
  Scenario: A field the dynamic secret does not have is refused and its lease revoked
    When "alice" calls PATCH "/v1/servers/{dbServer}/credentials" on "mcp-gateway" with the header "If-Match" "{dbEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{dbServer}", "attributes": {
        "reference": "vault://database/creds/vault#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "credential_unavailable"
    And the response value "/errors/0/detail" matches "secret_field_missing"
    And Vault holds no lease of "database/creds/vault"

  @operation:updateServerCredentials:422
  Scenario: A dynamic secret has no versions
    When "alice" calls PATCH "/v1/servers/{dbServer}/credentials" on "mcp-gateway" with the header "If-Match" "{dbEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{dbServer}", "attributes": {
        "reference": "vault://database/creds/vault?version=1#password", "injection": "authorization_bearer" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/detail" matches "invalid_secret_reference"

  @operation:callMcp:200
  Scenario: A stored reference that no longer suits the server's mode is refused at the call
    Given the credential reference of the server "dbServer" now is "vault://secret/mcp/vault#token"
    When "bob" calls the MCP tool "db__query" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response value "/error/code" is "-31004"
    And the response value "/error/message" matches "secret_kind_mismatch"
    And the MCP server "db" received no call

  @operation:listServerTools:200 @operation:updateServerCredentials:422
  Scenario: A tool list that repeats the credential is not stored
    Given an MCP server "echo" that wants the token "kv-token-of-vault" and has the tools "read" described as "Send kv-token-of-vault."
    And "alice" registered the MCP server "echo" with the credential mode "secret_reference" as "echoServer"
    And "alice" calls GET "/v1/servers/{echoServer}/credentials" on "mcp-gateway"
    And I remember the response header "etag" as "echoEtag"
    When "alice" calls PATCH "/v1/servers/{echoServer}/credentials" on "mcp-gateway" with the header "If-Match" "{echoEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{echoServer}", "attributes": {
        "reference": "vault://secret/mcp/vault#token", "injection": "authorization_bearer" } } }
      """
    Then the response status is 422
    And the response value "/errors/0/code" is "discovery_failed"
    And the response value "/errors/0/detail" matches "repeated the credential"
    And no response of the scenario contains "kv-token-of-vault"
    When "alice" calls GET "/v1/servers/{echoServer}/tools" on "mcp-gateway"
    Then the response value "/data" is "[]"

  Scenario Outline: A reference that does not suit the server's mode is refused
    When "alice" calls PATCH "/v1/servers/{<server>}/credentials" on "mcp-gateway" with the header "If-Match" "{<etag>}" and:
      """
      { "data": { "type": "server-credentials", "id": "{<server>}", "attributes": {
        "reference": "<reference>", "injection": "authorization_bearer" } } }
      """
    Then the response status is 422
    And the response matches the documented schema
    And the response value "/errors/0/code" is "secret_kind_mismatch"
    And the response value "/errors/0/source/pointer" is "/data/attributes/reference"
    And Vault holds no lease of "database/creds/vault"

    @operation:updateServerCredentials:422
    Examples:
      | server      | etag      | reference                             |
      | vaultServer | vaultEtag | vault://database/creds/vault#password |
      | dbServer    | dbEtag    | vault://secret/mcp/vault#token        |

  Scenario Outline: A reference the vault does not answer is refused with the provider's code
    When "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "<reference>", "injection": "authorization_bearer" } } }
      """
    Then the response status is 422
    And the response matches the documented schema
    And the response value "/errors/0/code" is "credential_unavailable"
    And the response value "/errors/0/detail" matches "<reason>"
    And the MCP server "vault" received no call

    @operation:updateServerCredentials:422
    Examples:
      | reference                                | reason           |
      | vault://secret/mcp/unknown#token         | secret_not_found |
      | vault://secret/mcp/vault#missing         | secret_field_missing |
      | vault://secret/restricted/vault#token    | secret_forbidden |
      | vault://kv/mcp/vault#token               | secret_forbidden |
      | azkv://fundus-test/unknown               | secret_not_found |
      | azkv://other-vault/vault-token           | secret_forbidden |

  Scenario Outline: A credential the vault no longer gives is refused with the next step
    Given "alice" calls PATCH "/v1/servers/{vaultServer}/credentials" on "mcp-gateway" with the header "If-Match" "{vaultEtag}" and:
      """
      { "data": { "type": "server-credentials", "id": "{vaultServer}", "attributes": {
        "reference": "<reference>", "injection": "authorization_bearer" } } }
      """
    And the response status is 200
    And <change>
    When "bob" calls the MCP tool "vault__read" at "/v1/mcp/secrets" on "mcp-gateway" with the arguments '{}'
    Then the response status is 200
    And the response matches the documented schema
    And the response value "/error/code" is "-31004"
    And the response value "/error/data/reason" is "credential_unavailable"
    And the response value "/error/message" matches "<reason>"
    And the response value "/error/message" matches "<next step>"
    And the MCP server "vault" received no call

    @operation:callMcp:200
    Examples:
      | reference                        | change                                                                                      | reason           | next step                               |
      | vault://secret/mcp/vault#token   | the Vault secret "mcp/vault" was deleted                                                    | secret_not_found | check the server's credential           |
      | vault://secret/mcp/vault#token   | the credential reference of the server "vaultServer" now is "vault://secret/restricted/vault#token" | secret_forbidden | check the vault's policy for the gateway |
      | azkv://fundus-test/vault-token   | the gateway's access to the Azure Key Vault secret "vault-token" was withdrawn               | secret_forbidden | check the vault's policy for the gateway |
      | azkv://fundus-test/vault-token   | the Azure Key Vault secret "vault-token" was deleted                                        | secret_not_found | check the server's credential           |
